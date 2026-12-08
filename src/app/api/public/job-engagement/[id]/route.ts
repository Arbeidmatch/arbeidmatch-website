import { NextRequest, NextResponse } from "next/server";

import { firstToday, isBotAgent, osloDay, SEEN_COOKIE, SEEN_MAX_AGE_SECONDS, type EngagementAction } from "@/lib/job-engagement";
import { cleanPreviewToken, PREVIEW_COOKIE, PREVIEW_HEADER } from "@/lib/market-jobs/pure";
import { portalSecret } from "@/lib/prosjekter/ats";
import { atsBaseUrl } from "@/lib/jobs-fetch";

/**
 * The job page's four numbers, on this site's own origin (ORDER 57).
 *
 * The ATS refuses a browser on its public API (his rule: the public uses
 * arbeidmatch.no, never the ATS), so the page asks here and this server asks
 * the ATS. A job id and an action travel; nothing about the visitor does,
 * beyond the user agent (crawlers are not counted) and the address the rate
 * limit is kept by.
 *
 * ORDER 602 (30 November 2026): a view and a share are counted once per
 * visitor per job per day (lib/job-engagement.ts), never for a bot or a member
 * of staff, and only this server may ask the ATS to count them: it sends the
 * portal secret and, for staff, the RecOS preview token, so the ATS can leave
 * them out as well.
 */
// ORDER 818: the same configured host as every other ATS call on the site.
const ATS = `${atsBaseUrl()}/api/public/jobs`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = "force-dynamic";

function forwardHeaders(request: NextRequest): Record<string, string> {
  return {
    "content-type": "application/json",
    "user-agent": request.headers.get("user-agent") ?? "ArbeidMatch Website",
    "x-forwarded-for": (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
  };
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Unknown job" }, { status: 400 });
  const res = await fetch(`${ATS}/${id}/engagement`, { headers: forwardHeaders(request), cache: "no-store" }).catch(() => null);
  if (!res) return NextResponse.json({ error: "Unavailable" }, { status: 502 });
  return NextResponse.json(await res.json().catch(() => ({})), { status: res.status, headers: { "Cache-Control": "no-store" } });
}

/** A view or a share: counted at most once per visitor per job per day. */
async function countOnce(request: NextRequest, id: string, action: EngagementAction): Promise<NextResponse> {
  const noStore = { "Cache-Control": "no-store" };
  if (isBotAgent(request.headers.get("user-agent"))) return NextResponse.json({ ok: true, counted: false, skipped: "crawler" }, { headers: noStore });
  const day = osloDay();
  const seen = firstToday(request.cookies.get(SEEN_COOKIE)?.value, action, id, day);
  if (!seen.first) return NextResponse.json({ ok: true, counted: false, skipped: "repeat" }, { headers: noStore });
  const secret = portalSecret();
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503, headers: noStore });
  const token = cleanPreviewToken(request.cookies.get(PREVIEW_COOKIE)?.value);
  const res = await fetch(`${ATS}/${id}/engagement`, {
    method: "POST",
    headers: { ...forwardHeaders(request), "x-arbeidmatch-website-secret": secret, ...(token ? { [PREVIEW_HEADER]: token } : {}) },
    body: JSON.stringify({ action }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  if (!res) return NextResponse.json({ error: "Unavailable" }, { status: 502, headers: noStore });
  const answer = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const out = NextResponse.json(answer, { status: res.status, headers: noStore });
  // Remembered only once the ATS has counted it, so a failed call can be tried again.
  if (res.ok && answer.counted === true) {
    out.cookies.set(SEEN_COOKIE, seen.cookie, { path: "/", maxAge: SEEN_MAX_AGE_SECONDS, httpOnly: true, secure: true, sameSite: "lax" });
  }
  return out;
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Unknown job" }, { status: 400 });
  const body = (await request.json().catch(() => ({}))) as { action?: unknown };
  const action = String(body.action ?? "");
  if (action === "view" || action === "share") return countOnce(request, id, action);
  const target =
    action === "like"
      ? { url: `${ATS}/${id}/like`, method: "POST", body: undefined }
      : action === "unlike"
        ? { url: `${ATS}/${id}/like`, method: "DELETE", body: undefined }
        : null;
  if (!target) return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  const res = await fetch(target.url, { method: target.method, headers: forwardHeaders(request), body: target.body, cache: "no-store" }).catch(() => null);
  if (!res) return NextResponse.json({ error: "Unavailable" }, { status: 502 });
  return NextResponse.json(await res.json().catch(() => ({})), { status: res.status });
}
