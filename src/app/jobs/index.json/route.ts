import { NextResponse, type NextRequest } from "next/server";

import { atsBaseUrl } from "@/lib/jobs-fetch";
import { getBoard } from "@/lib/jobs-facets";
import { fetchMarketJobs, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import type { JobIndex } from "@/lib/market-jobs/job-index";
import { marketRow, ownRow } from "@/lib/market-jobs/job-list";

/**
 * ORDER 711: every open job as one compact index, loaded once by /jobs, which
 * then filters, counts and pages in the browser with no further request.
 *
 * Public advert facts only, nothing about a person. Kept at the CDN for five
 * minutes and served stale while it refreshes, so a visitor's press waits for
 * nobody and RecOS is asked about once per five minutes, not once per visit.
 *
 * NEVER CACHED WHEN IT FAILED. A board that could not be read answers 503 with
 * no-store: the page then keeps the server's list and its filters as page loads,
 * and the next request tries again. An empty index in the cache would tell
 * every visitor for five minutes that there is no work (the reason written on
 * the /jobs page). The same holds for the market jobs: a failed read of them
 * answers 503 too, and an index without any is sent but not kept.
 *
 * ?preview=1 is the staff preview of the market jobs while the Go public switch
 * is off: read with the visitor's own preview cookie and never kept anywhere,
 * so one person's preview never reaches the next visitor. The page asks for it
 * only when the visitor carries the cookie.
 */
export const dynamic = "force-dynamic";

const PUBLIC_CACHE = "public, max-age=0, s-maxage=300, stale-while-revalidate=600";

export async function GET(request: NextRequest) {
  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const token = preview ? await previewTokenFromCookies() : null;
  const [board, market] = await Promise.all([getBoard(), fetchMarketJobs(token)]);
  if (!board.ok || !market.ok) {
    return NextResponse.json({ error: "board_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const body: JobIndex = {
    v: 1,
    own: board.jobs.map(ownRow),
    market: market.jobs.map(marketRow),
    privateTest: market.privateTest,
    staff: market.staff,
    ats: atsBaseUrl(),
  };
  return NextResponse.json(body, { headers: { "Cache-Control": preview ? "private, no-store" : !board.firmUnavailable && market.jobs.length ? PUBLIC_CACHE : "no-store" } });
}
