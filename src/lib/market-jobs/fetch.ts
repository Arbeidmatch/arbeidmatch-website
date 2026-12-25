import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { atsBaseUrl } from "@/lib/jobs-fetch";
import { portalSecret } from "@/lib/prosjekter/ats";
import { cleanPreviewToken, PREVIEW_COOKIE, PREVIEW_HEADER, type MarketEventInput } from "./pure";
import type { MarketJobsList, MarketSiteDetail } from "./types";

/**
 * The server-side reads and writes of the market jobs (ORDER 514).
 *
 * EVERY READ IS PER REQUEST, `cache: "no-store"`, and that is the whole point.
 * While the owner's Go public switch is off the ATS answers a request without
 * a valid preview token with no jobs, and answers a staff member's preview
 * with the jobs. A response cached here would hand one person's preview to
 * the next visitor, so nothing is ever kept between requests.
 */

/** The staff preview token from this request's cookie, or null for every visitor. */
export async function previewTokenFromCookies(): Promise<string | null> {
  const jar = await cookies();
  return cleanPreviewToken(jar.get(PREVIEW_COOKIE)?.value);
}

function previewHeaders(token: string | null): Record<string, string> {
  return token ? { [PREVIEW_HEADER]: token } : {};
}

const FAILED: MarketJobsList = { jobs: [], privateTest: false, staff: false, ok: false };

/** Two tries: a list RecOS is still building when the first one gives up is usually ready for the second. */
const LIST_TRIES = 2;
const LIST_TIMEOUT_MS = 5_000;

/**
 * The market jobs for this request. Never throws. `ok` tells "there are none" from "RecOS did not answer":
 * on 16 December 2026 one slow answer, read as an empty list, was kept at the edge and every visitor saw
 * 7 jobs instead of 493. Whoever keeps the answer for others checks `ok` first.
 * keepSeconds (ORDER 1067): the visitors' copy of /jobs kept at the edge reads them kept that long;
 * a read with a preview token is never kept.
 */
export async function fetchMarketJobs(token: string | null, keepSeconds?: number): Promise<MarketJobsList> {
  let why = "";
  for (let i = 0; i < LIST_TRIES; i++) {
    try {
      const res = await fetch(`${atsBaseUrl()}/api/public/market-jobs`, {
        headers: previewHeaders(token),
        ...(keepSeconds && !token ? { next: { revalidate: keepSeconds } } : { cache: "no-store" as const }),
        signal: AbortSignal.timeout(LIST_TIMEOUT_MS),
      });
      if (!res.ok) {
        why = `status ${res.status}`;
        // A second immediate read cannot fix a refusal or a rate limit.
        if (res.status < 500 || res.headers.has("retry-after")) break;
        continue;
      }
      const body = (await res.json()) as { data?: Partial<MarketJobsList> };
      if (!Array.isArray(body.data?.jobs)) {
        why = "no list in the answer";
        break;
      }
      const { jobs, staff, privateTest } = body.data;
      if (!token && (staff || privateTest || jobs.some((j) => j?.privateTest))) {
        why = "preview received for a public request";
        break;
      }
      // Dropping bad rows silently would allow a partial response to replace the full board.
      if (jobs.some((j) => !j || j.kind !== "market" || typeof j.id !== "string" || !j.id || j.state !== "open")
        || new Set(jobs.map((j) => j.id)).size !== jobs.length) {
        why = "invalid or duplicate market job";
        break;
      }
      return { jobs, privateTest: body.data.privateTest === true, staff: body.data.staff === true, ok: true };
    } catch (e) {
      why = e instanceof Error ? e.name : "unreachable";
    }
  }
  console.error("[market-jobs] the list could not be read:", why);
  return FAILED;
}

/**
 * One market job, or null for "not there" and "the ATS did not answer" alike.
 * Wrapped in React's per-request cache so the page and its metadata share one
 * call; nothing outlives the request.
 */
export const fetchMarketJob = cache(async (id: string, token: string | null): Promise<{ job: MarketSiteDetail; staff: boolean } | null> => {
  try {
    const res = await fetch(`${atsBaseUrl()}/api/public/market-jobs/${encodeURIComponent(id)}`, {
      headers: previewHeaders(token),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: MarketSiteDetail; staff?: boolean };
    if (!body.data || body.data.kind !== "market" || body.data.id !== id) return null;
    if (!token && (body.staff || body.data.privateTest)) return null;
    return { job: body.data, staff: body.staff === true };
  } catch {
    return null;
  }
});

/**
 * ORDER 1281: a public advert that gave way to the same job published with us.
 * RecOS answers its 404 with the address of ours, only ever a page of our own
 * job or of a firm's advert; null for every other missing job.
 */
export async function fetchMarketReplacement(id: string, token: string | null): Promise<string | null> {
  try {
    const res = await fetch(`${atsBaseUrl()}/api/public/market-jobs/${encodeURIComponent(id)}`, {
      headers: previewHeaders(token),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.status !== 404) return null;
    const path = ((await res.json()) as { replacedBy?: unknown }).replacedBy;
    return typeof path === "string" && /^\/(?:stilling|jobb)\/[\w%.~-]+$/.test(path) ? path : null;
  } catch {
    return null;
  }
}

export type MarketEventResult = { status: number; body: Record<string, unknown> };

/**
 * One event, server to server with the shared secret. The visitor is named
 * only by the anonymous id; the address is never sent.
 */
export async function postMarketEvent(
  id: string,
  event: MarketEventInput,
  visitor: { visitorId: string; userAgent: string },
  token: string | null,
): Promise<MarketEventResult> {
  const secret = portalSecret();
  if (!secret) return { status: 503, body: { error: "not_configured" } };
  try {
    const res = await fetch(`${atsBaseUrl()}/api/public/market-jobs/${encodeURIComponent(id)}/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-arbeidmatch-website-secret": secret, ...previewHeaders(token) },
      body: JSON.stringify({ ...event, visitorId: visitor.visitorId, userAgent: visitor.userAgent }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: res.status, body: body ?? { error: "bad_answer" } };
  } catch {
    return { status: 503, body: { error: "unreachable" } };
  }
}

/**
 * Check if I fit, server to server with the shared secret: the visitor's yes and
 * no go to RecOS, which answers the button to show. Nothing that names the
 * visitor is sent.
 */
export async function postMarketFit(id: string, answers: Record<string, boolean>, token: string | null): Promise<MarketEventResult> {
  const secret = portalSecret();
  if (!secret) return { status: 503, body: { error: "not_configured" } };
  try {
    const res = await fetch(`${atsBaseUrl()}/api/public/market-jobs/${encodeURIComponent(id)}/fit`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-arbeidmatch-website-secret": secret, ...previewHeaders(token) },
      body: JSON.stringify({ answers }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: res.status, body: body ?? { error: "bad_answer" } };
  } catch {
    return { status: 503, body: { error: "unreachable" } };
  }
}
