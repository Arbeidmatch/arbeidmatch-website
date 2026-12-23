import { NextRequest, NextResponse } from "next/server";
import { hasHoneypotValue, isRateLimited } from "@/lib/requestProtection";
import { filledTooFast } from "@/lib/humanCheck";
import { atsBase, portalSecret, visitorIp } from "@/lib/prosjekter/ats";
import { contactFormProblem, subjectCarriesJob } from "@/lib/contactUs";

/**
 * "Contact us" from a job page (ORDER 1286). The page writes here, on its own
 * origin; this passes the message to RecOS with the portal secret and the
 * visitor's address, because RecOS refuses a browser. The answer to the page
 * is the same whoever wrote: RecOS never says whether the address has a profile.
 * A robot (the hidden field, a form sent too fast) is told "sent" and nothing
 * goes on.
 */
export async function POST(request: NextRequest) {
  if (isRateLimited(request, "contact-us", 20, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, code: "paused" }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "Something went wrong. Reload the page and try again." }, { status: 400 });
  if (hasHoneypotValue(body) || filledTooFast(body)) return NextResponse.json({ ok: true });

  const subject = typeof body.subject === "string" ? body.subject : "";
  const message = typeof body.message === "string" ? body.message : "";
  const email = typeof body.email === "string" ? body.email : "";
  const problem = contactFormProblem(subject, message, email);
  if (problem) return NextResponse.json({ ok: false, error: problem }, { status: 400 });
  const job = typeof body.job === "string" && subjectCarriesJob(subject) ? body.job.slice(0, 40) : "";

  const secret = portalSecret();
  if (!secret) return NextResponse.json({ ok: false, error: "We could not send your message. Please try again." }, { status: 503 });
  const headers: Record<string, string> = { "x-arbeidmatch-website-secret": secret, "Content-Type": "application/json" };
  const ip = visitorIp(request.headers);
  if (ip) headers["x-arbeidmatch-applicant-ip"] = ip;
  const res = await fetch(`${atsBase()}/api/public/contact-message`, {
    method: "POST",
    headers,
    body: JSON.stringify({ subject, message: message.trim().slice(0, 3800), email: email.trim(), job }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res) return NextResponse.json({ ok: false, error: "We could not send your message. Please try again." }, { status: 503 });
  const answer = (await res.json().catch(() => null)) as { ok?: boolean; code?: string; sent?: number; error?: string } | null;
  if (res.ok && answer?.ok) return NextResponse.json({ ok: true });
  if (res.status === 429) return NextResponse.json({ ok: false, code: "paused", sent: Number(answer?.sent) || 3 }, { status: 429 });
  if (res.status === 400 && answer?.error) return NextResponse.json({ ok: false, error: answer.error }, { status: 400 });
  return NextResponse.json({ ok: false, error: "We could not send your message. Please try again." }, { status: 502 });
}
