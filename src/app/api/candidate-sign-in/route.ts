import { NextRequest, NextResponse } from "next/server";

import { isRateLimited } from "@/lib/requestProtection";
import { atsBase, portalSecret, visitorIp } from "@/lib/prosjekter/ats";
import { codeForAnswer } from "@/components/candidate-login/candidateLoginRules";

export const dynamic = "force-dynamic";

/**
 * The server side of the candidate's sign-in on /candidate-login (ORDER 426).
 * The page posts here; this asks RecOS (api/public/candidate-sign-in, server
 * to server with the portal secret, the visitor's own address vouched for) to
 * mail the code or check it. RecOS's answer goes back to the page as it came:
 * an error to show, the gate to open, the profile step, or the one-time
 * handover token the page then posts to RecOS so the session opens there.
 *
 * Only the fields the sign-in uses go on; nothing is stored or logged here.
 *
 * ORDER 672, F6: every answer that is not a success carries a `code` the
 * page says in the person's language. RecOS's own door refusals (forbidden,
 * visitor_unknown, invalid_body, invalid_action, a rate limit) are named here,
 * so the page never shows one raw.
 */

/** A refusal with its code; `error` stays English for anything that still reads it. */
function refuse(status: number, code: string, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, code, ...extra }, { status });
}

const FIELDS = ["email", "code", "ticket", "full_name", "next", "invite", "gate", "consent", "consent_source", "birth_date"] as const;

export async function POST(request: NextRequest) {
  // Per instance, only against a flood: a crew on one network signs in together (ORDER 672, F3); RecOS counts per address.
  if (isRateLimited(request, "candidate-sign-in", 120, 10 * 60 * 1000)) {
    return refuse(429, "too_many_attempts", "Too many attempts. Wait a few minutes and try again.");
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = body?.action;
  if (!body || (action !== "code" && action !== "verify")) return refuse(400, "invalid_request", "Something went wrong. Reload the page and try again.");

  const secret = portalSecret();
  if (!secret) return refuse(503, "unavailable", "Sign-in is not available right now. Try again in a moment.");

  const payload: Record<string, unknown> = { action };
  for (const key of FIELDS) if (body[key] !== undefined) payload[key] = body[key];

  const headers: Record<string, string> = { "x-arbeidmatch-website-secret": secret, "Content-Type": "application/json" };
  const ip = visitorIp(request.headers);
  if (ip) headers["x-arbeidmatch-applicant-ip"] = ip;

  const res = await fetch(`${atsBase()}/api/public/candidate-sign-in`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res) return refuse(503, "unavailable", "We could not reach the sign-in right now. Try again in a moment.");

  const answer = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!answer) return refuse(502, "failed", "We could not sign you in. Try again.");
  const code = codeForAnswer(res.status, answer);
  return NextResponse.json(code ? { ...answer, code } : answer, { status: res.status });
}
