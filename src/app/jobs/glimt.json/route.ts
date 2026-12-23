import { NextResponse, type NextRequest } from "next/server";

import { getBoard } from "@/lib/jobs-facets";
import { glimtJobOf } from "@/lib/glimt/feed-server";
import { glimtFeedJobs } from "@/lib/glimt/public-advert";
import { fetchMarketJobs, previewTokenFromCookies } from "@/lib/market-jobs/fetch";

/**
 * ORDER 1067: Glimt's jobs, loaded by the browser only when Glimt opens.
 *
 * Measured on 14 December 2026, these jobs were 397 KB of the 686 KB /jobs
 * document, sent to every visitor, also on a computer where Glimt only opens
 * on a press. The same jobs, in the same order, built by the same functions
 * the page used (ORDER 860: our own first, then the public adverts).
 *
 * Cached exactly as /jobs/index.json is, for the same reasons: five minutes at
 * the CDN, never when the board could not be read, and ?preview=1 (a member of
 * staff's market preview) read with the visitor's own cookie and kept nowhere.
 * Without the market jobs our own are still answered, for this visitor only.
 */
export const dynamic = "force-dynamic";

const PUBLIC_CACHE = "public, max-age=0, s-maxage=300, stale-while-revalidate=600";

export async function GET(request: NextRequest) {
  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const token = preview ? await previewTokenFromCookies() : null;
  const [board, market] = await Promise.all([getBoard(), fetchMarketJobs(token)]);
  if (!board.ok || !board.glimt) {
    return NextResponse.json({ error: "board_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  // ORDER 1284: the Recommended order of the list: our staffing jobs, then our recruitment jobs, then the rest, each as the board sends them.
  const rank = (j: (typeof board.jobs)[number]) => (j.engagement === "staffing" ? 0 : j.engagement === "recruitment" ? 1 : 2);
  const own = [...board.jobs].sort((a, b) => rank(a) - rank(b));
  const jobs = glimtFeedJobs(own.map(glimtJobOf), market.jobs, board.glimt.trades ?? []);
  return NextResponse.json({ jobs }, { headers: { "Cache-Control": preview ? "private, no-store" : !board.firmUnavailable && market.ok && market.jobs.length ? PUBLIC_CACHE : "no-store" } });
}
