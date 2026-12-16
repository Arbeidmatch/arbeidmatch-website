import { ImageResponse } from "next/og";
import { fetchMarketJob } from "@/lib/market-jobs/fetch";
import { MARKET_TEXTS } from "@/lib/market-jobs/i18n";
import { isMarketId } from "@/lib/market-jobs/pure";
import { SHARE_HEIGHT, SHARE_WIDTH, shareFonts } from "@/lib/share-picture/glimt-share";
import { MarketShareCard, PlainShareCard, marketShareInputs } from "@/lib/share-picture/market-share";

/**
 * The 1200 x 630 picture a link card of /jobs/m/<id> shows (ORDER 954), board 2
 * of the frozen mockup. Read as an ordinary visitor, never with a staff preview,
 * in English for every ?lang of the page. A closed job and a job not found draw
 * the plain tile with the page's own words (ORDER 652). Kept by the network for
 * the same five minutes as the job data.
 */

const SHARE_CACHE = "public, max-age=300, s-maxage=300";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const found = isMarketId(id) ? await fetchMarketJob(id, null) : null;
  const t = MARKET_TEXTS.en;
  const card = !found ? (
    <PlainShareCard words={t.notFound} />
  ) : found.job.state === "closed" ? (
    <PlainShareCard words={t.closed} />
  ) : (
    <MarketShareCard inputs={marketShareInputs(found.job)} />
  );
  return new ImageResponse(card, {
    width: SHARE_WIDTH,
    height: SHARE_HEIGHT,
    fonts: await shareFonts(),
    headers: { "Cache-Control": SHARE_CACHE },
  });
}
