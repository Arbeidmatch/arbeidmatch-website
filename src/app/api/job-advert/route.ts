import { NextRequest } from "next/server";

import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { atsRelay } from "@/lib/atsRelay";
import { ADVERT_RATE, marketAdvertPayload, ownAdvertPayload } from "@/lib/job-detail/advert-payload";
import { fetchPublicJob } from "@/lib/jobs-fetch";
import { fetchMarketJob, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { parseMarketLang } from "@/lib/market-jobs/i18n";
import { isMarketId } from "@/lib/market-jobs/pure";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * ORDER 1285, DO 4: the rest of a job advert, its language choice and its map, loaded by View more.
 *
 * The page's first HTML holds only the opening, so a scraper that reads pages gets the opening and no more;
 * this answers a person's press, a few times a minute per address at most, and never a known assistant crawler.
 * count=1 is sent once per visit by the page (session storage, no cookie) and is passed on as an anonymous
 * total per job: the kind and the job, nothing about the visitor.
 */

const AI_AGENT = /GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-User|anthropic-ai|PerplexityBot|Google-Extended|Applebot-Extended|CCBot|Bytespider|Amazonbot|meta-externalagent|Diffbot|cohere-ai/i;

const SLUG = /^[a-z0-9][a-z0-9-]{2,160}$/;

export async function GET(request: NextRequest) {
  if (AI_AGENT.test(request.headers.get("user-agent") ?? "")) return noStoreJson({ error: "forbidden" }, { status: 403 });
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind");
  const ref = (params.get("ref") ?? "").trim();
  if ((kind !== "own" || !SLUG.test(ref)) && (kind !== "market" || !isMarketId(ref))) {
    return noStoreJson({ error: "bad_request" }, { status: 400 });
  }
  const rate = getRateLimitResult(request, "job-advert", ADVERT_RATE.max, ADVERT_RATE.windowMs);
  if (rate.limited) {
    return noStoreJson({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }

  if (kind === "own") {
    const job = await fetchPublicJob(ref);
    if (!job) return noStoreJson({ error: "not_found" }, { status: 404 });
    if (params.get("count") === "1") void countViewMore(request, "own", job.id);
    return noStoreJson(ownAdvertPayload(job));
  }

  const token = await previewTokenFromCookies();
  const found = await fetchMarketJob(ref, token);
  if (!found || found.job.state === "closed") return noStoreJson({ error: "not_found" }, { status: 404 });
  const lang = parseMarketLang(params.get("lang") ?? "en");
  if (params.get("count") === "1") void countViewMore(request, "market", found.job.id);
  // The place and its county, as the page's hero prints it (the card's place line also names the employer).
  const place = [...new Set([found.job.place, found.job.county, "Norway"].filter(Boolean))].join(", ");
  return noStoreJson(marketAdvertPayload(found.job, lang, place));
}

/** The anonymous View more total per job (DO 4): kind and job only, never an address, a cookie or a visitor id. */
async function countViewMore(request: NextRequest, kind: "own" | "market", job: string) {
  try {
    const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
    await atsRelay("job_view_more", { host, kind, job });
  } catch {
    /* a count never fails the press */
  }
}
