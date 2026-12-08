import { NextRequest, NextResponse } from "next/server";
import { createSmtpTransporter, sendMailWithRetry, signedInMailHeaders } from "@/lib/createSmtpTransporter";
import { isRecipientRefused } from "@/lib/visitorMail";
import { notifyError } from "@/lib/errorNotifier";
import { TALENT_NETWORK_FORM_ENABLED } from "@/lib/featureFlags";
import { hasHoneypotValue, isRateLimited } from "@/lib/requestProtection";
import { formatEmailTimestampCet } from "@/lib/emailPremiumTemplate";
import { CANDIDATE_REGISTER_URL, profileRequestLetter, verifiedProfileNoticeLetter } from "@/lib/emails/letters";
import { unsubscribeUrlFor } from "@/lib/emailSubscription";
import { candidateGateBodySchema, gateSourceFrom, isAdult, parseCitizenshipRule } from "@/lib/candidateGate";
import { candidateRegisterUrlWithGate } from "@/lib/candidatePortal";
import { atsBase, portalSecret, visitorIp } from "@/lib/prosjekter/ats";
import { safeNext } from "@/components/candidate-login/candidateLoginRules";
import { CITIZENSHIP_REFUSED, INPUT_REFUSALS, fieldCode, isReservedTestAddress, markSent, waitSeconds } from "./joinRules";

export const dynamic = "force-dynamic";

/**
 * The server side of the one entry gate (ORDER 396). The sheet on
 * /candidate-register posts citizenship, date of birth, e-mail, the consent
 * and the source here; this asks RecOS to store them (api/public/candidate-gate,
 * server to server with the portal secret) and gets a single-use token back.
 * The visitor's letter carries that token to RecOS's register page, which
 * makes no profile without it. The notice to cv@ stays, as before.
 *
 * GET says which citizenship rule RecOS holds, so the sheet asks the right
 * question.
 *
 * ORDER 672 (2 December 2026):
 *   - every refusal carries a `code` the sheet says in English or Norwegian;
 *     a wrong answer names its field and raises no alarm (F6);
 *   - `ticket`: the address was proven by a code in this visit. RecOS then
 *     marks the token proven and it goes back to the page, which finishes the
 *     profile at once; no letter, no second code (F1). The notice to cv@ goes
 *     as always. `action: "renew"` with the old `gate` makes a new link from
 *     an expired one;
 *   - the limits per address and per network are RecOS's, counted on the
 *     stored entries every instance shares (F3); this keeps only one request
 *     a minute per address, counted once a letter has gone out;
 *   - success is said only when the visitor's letter was accepted for
 *     sending (F4);
 *   - the letter's link carries the page to land on and the language (F8).
 */

/** A refusal with its code; `error` stays English for the older sheets that still show it. */
function refuse(status: number, code: string, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, code, ...extra }, { status });
}

type GateAnswer = { status: number; body: { token?: unknown; error?: unknown; proven?: unknown; retry_after_sec?: unknown } | null };

/** What RecOS's gate answered, as the page is told it; null when a token came back. */
async function gateRefusal(gate: GateAnswer, route: string): Promise<NextResponse | null> {
  const error = typeof gate.body?.error === "string" ? gate.body.error : "";
  if (gate.status === 403 && error === "under_age") return refuse(403, "under_age", "You must be 18 or older to create a profile.");
  if (gate.status === 403 && error === "citizenship_not_accepted") return refuse(403, "citizenship", CITIZENSHIP_REFUSED);
  if (gate.status === 400 && error in INPUT_REFUSALS) return refuse(400, error, INPUT_REFUSALS[error]);
  if (gate.status === 429) {
    return refuse(429, "too_many_requests", "Too many requests for this e-mail or this network. Try again in an hour.", { retry_after_sec: Number(gate.body?.retry_after_sec) || 3600 });
  }
  if (gate.status === 409 && error === "gate_not_renewable") return refuse(409, "gate_not_renewable", "That link cannot be renewed. Answer the questions to create your profile.");
  if (gate.status >= 200 && gate.status < 300 && typeof gate.body?.token === "string" && gate.body.token) return null;
  await notifyError({ route, error: new Error(`RecOS gate answered ${gate.status || "nothing"}`) });
  return refuse(503, "gate_unavailable", "We could not create your link right now. Please try again in a few minutes.");
}

async function postGate(body: Record<string, unknown>, ip: string | null): Promise<GateAnswer> {
  const res = await askRecos("/api/public/candidate-gate", { method: "POST", ip, body: JSON.stringify(body) });
  return { status: res?.status ?? 0, body: ((await res?.json().catch(() => null)) as GateAnswer["body"]) ?? null };
}

/**
 * Mails the visitor the link. "sent" only when the mail server accepted it;
 * "refused" when it turned the address away (a typo), else "failed".
 */
async function mailVisitorLetter(email: string, registerUrl: string): Promise<"sent" | "refused" | "failed" | "no_transport"> {
  const transporter = createSmtpTransporter();
  if (!transporter) return "no_transport";
  const letter = profileRequestLetter({
    to: email,
    unsubscribeUrl: await unsubscribeUrlFor(email, "candidate-join-network"),
    registerUrl,
  });
  try {
    await sendMailWithRetry(transporter, {
      ...signedInMailHeaders(),
      to: email,
      subject: letter.subject,
      text: `You are receiving this email because you, or someone who entered your email address, requested to create a candidate profile with ArbeidMatch.

If this was you, continue by creating your profile here: ${registerUrl}

The link works once, for 7 days. This confirmation step helps us reduce false accounts and make sure we handle personal data in accordance with GDPR. If you did not make this request, you can safely ignore this email.`,
      html: letter.html,
    });
    return "sent";
  } catch (error) {
    // A refused address is not our fault and not an incident: the visitor is asked to check it.
    if (isRecipientRefused(error)) return "refused";
    await notifyError({ route: "/api/candidate-join-network (visitor letter)", error });
    return "failed";
  }
}

/** The page's answer once the letter's fate is known (F4: success only for a letter accepted for sending). */
function letterAnswer(outcome: Awaited<ReturnType<typeof mailVisitorLetter>>, email: string): NextResponse {
  if (outcome === "sent") {
    markSent(email);
    return NextResponse.json({ success: true });
  }
  if (outcome === "refused") return refuse(422, "address_refused", "We could not send the link to that address. Please check it and try again.");
  if (outcome === "no_transport") return refuse(503, "mail_unavailable", "E-mail cannot be sent right now. Try again in a few minutes.");
  return refuse(502, "letter_failed", "We could not send the e-mail with your link. Please try again.");
}

const RENEW_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A new link from an expired one, for the address it was made for (F1). */
async function renew(request: NextRequest, body: Record<string, unknown>): Promise<NextResponse> {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!RENEW_EMAIL.test(email) || email.length > 320) return refuse(400, "invalid_email", INPUT_REFUSALS.invalid_email);
  const gateToken = typeof body.gate === "string" ? body.gate.trim().slice(0, 300) : "";
  if (!gateToken) return refuse(409, "gate_not_renewable", "That link cannot be renewed. Answer the questions to create your profile.");
  const wait = waitSeconds(email);
  if (wait) return refuse(429, "too_soon", "Please wait one minute before sending another request.", { retry_after_sec: wait });
  const ticket = typeof body.ticket === "string" ? body.ticket.slice(0, 200) : undefined;
  const gate = await postGate({ action: "renew", email, gate: gateToken, ...(ticket ? { ticket } : {}) }, visitorIp(request.headers));
  const refused = await gateRefusal(gate, "/api/candidate-join-network (renew)");
  if (refused) return refused;
  const token = String(gate.body?.token);
  if (gate.body?.proven === true) {
    markSent(email);
    return NextResponse.json({ success: true, proven: true, gate: token });
  }
  const lang = body.lang === "no" ? "no" : "en";
  return letterAnswer(await mailVisitorLetter(email, candidateRegisterUrlWithGate(token, { next: safeNext(typeof body.next === "string" ? body.next : ""), lang })), email);
}

async function askRecos(path: string, init: RequestInit & { ip?: string | null }): Promise<Response | null> {
  const secret = portalSecret();
  if (!secret) return null;
  const headers: Record<string, string> = { "x-arbeidmatch-website-secret": secret, "Content-Type": "application/json" };
  if (init.ip) headers["x-arbeidmatch-applicant-ip"] = init.ip;
  const { ip: _ip, ...rest } = init;
  void _ip;
  try {
    return await fetch(`${atsBase()}${path}`, { ...rest, headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    return null;
  }
}

export async function GET() {
  const res = await askRecos("/api/public/candidate-gate", { method: "GET" });
  const body = (await res?.json().catch(() => null)) as { citizenship_rule?: unknown } | null;
  return NextResponse.json({ citizenship_rule: parseCitizenshipRule(body?.citizenship_rule) });
}

export async function POST(request: NextRequest) {
  try {
    if (!TALENT_NETWORK_FORM_ENABLED) {
      return NextResponse.json(
        {
          error: "endpoint_disabled",
          message: `Talent network registration is currently routed through ${CANDIDATE_REGISTER_URL}`,
        },
        { status: 410 },
      );
    }

    const json = (await request.json().catch(() => null)) as unknown;
    if (json && typeof json === "object" && hasHoneypotValue(json as Record<string, unknown>)) {
      return NextResponse.json({ success: true });
    }
    // Against a flood only, per instance; the real limits per address and per network are RecOS's (F3).
    if (isRateLimited(request, "candidate-join-network-visitor", 40, 10 * 60 * 1000)) {
      return refuse(429, "too_many_requests", "Too many requests for this e-mail or this network. Try again in an hour.");
    }
    if (json && typeof json === "object" && (json as Record<string, unknown>).action === "renew") return await renew(request, json as Record<string, unknown>);
    const parsed = candidateGateBodySchema.safeParse(json);
    if (!parsed.success) {
      const code = fieldCode(parsed.error.issues);
      const sentence = INPUT_REFUSALS[code] ?? "This page is out of date. Reload it and try again.";
      return refuse(400, code, sentence);
    }
    const { email, citizenship, date_of_birth, consent_text_version, ticket } = parsed.data;
    // The door the sheet was opened from; else the general advert the visitor came by (am_ga, ORDER 253), else the site.
    const source = gateSourceFrom(new URLSearchParams({ source: parsed.data.source ?? "" }), request.cookies.get("am_ga")?.value);
    if (!isAdult(date_of_birth)) {
      return refuse(403, "under_age", "You must be 18 or older to create a profile.");
    }

    // One request a minute per address, counted only once a letter went out (F3, F4).
    const wait = waitSeconds(email);
    if (wait) return refuse(429, "too_soon", "Please wait one minute before sending another request.", { retry_after_sec: wait });

    const gate = await postGate(
      {
        email,
        citizenship,
        date_of_birth,
        consent: true,
        consent_text_version,
        source,
        ...(ticket ? { ticket } : {}),
        // ORDER 820: the Glimt answers ride with the source to the profile.
        ...(parsed.data.prescreen ? { prescreen: parsed.data.prescreen } : {}),
      },
      visitorIp(request.headers),
    );
    const refused = await gateRefusal(gate, "/api/candidate-join-network (gate)");
    if (refused) return refused;
    const token = String(gate.body?.token);
    const proven = gate.body?.proven === true;

    const transporter = createSmtpTransporter();
    if (!transporter && !proven) {
      await notifyError({ route: "/api/candidate-join-network", error: new Error("SMTP transporter not configured") });
      return refuse(503, "mail_unavailable", "E-mail cannot be sent right now. Try again in a few minutes.");
    }

    const ts = formatEmailTimestampCet();
    const citizenshipLine = citizenship === "eu_eea" ? "EU/EEA citizen" : "Norwegian work permit";
    const internalText = `Verified profile request\n\nCandidate email: ${email}\nCitizenship: ${citizenshipLine}\nAge 18 or older: yes\nGDPR consent confirmed: yes (${consent_text_version})\nSource: ${source ?? "site"}\nTimestamp: ${ts}`;

    // Our own notice goes first: it is the lead. The address typed is the visitor's,
    // and a mistyped one is refused by the server (550 5.1.1); that must never cost
    // us the candidate (ORDER 284, INC-2026-7C14AC). A failing notice is told to
    // #errors and does not stop the visitor's letter either (13 October 2026).
    const notice = verifiedProfileNoticeLetter({ email, timestamp: ts });
    if (isReservedTestAddress(email)) {
      // A TEST address: no notice to cv@ (nothing is mailed about a test).
    } else if (transporter) {
      await sendMailWithRetry(transporter, {
        ...signedInMailHeaders(),
        to: "cv@arbeidmatch.no",
        subject: notice.subject,
        text: internalText,
        html: notice.html,
      }).catch((error) => notifyError({ route: "/api/candidate-join-network (internal notice)", error }));
    } else {
      await notifyError({ route: "/api/candidate-join-network (internal notice)", error: new Error("SMTP transporter not configured") });
    }

    // Proven in this visit (F1): the page finishes the profile with the token now, no letter and no second code.
    if (proven) {
      markSent(email);
      return NextResponse.json({ success: true, proven: true, gate: token });
    }

    const lang = parsed.data.lang === "no" ? "no" : "en";
    return letterAnswer(await mailVisitorLetter(email, candidateRegisterUrlWithGate(token, { next: safeNext(parsed.data.next), lang })), email);
  } catch (error) {
    await notifyError({ route: "/api/candidate-join-network", error });
    console.error("[candidate-join-network]", error);
    return refuse(500, "general", "Something went wrong. Please try again later.");
  }
}
