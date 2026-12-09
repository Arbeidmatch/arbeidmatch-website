"use server";

/**
 * One public advert's full record for Glimt (ORDER 860): the questions of
 * Check if I fit, which Recommend me opens exactly as on the market job page,
 * and the key facts and English text Details shows. Asked for when the advert
 * comes on screen and not before; it is the same public record the market job
 * page reads (fetchMarketJob, with this visitor's own preview cookie), nothing more.
 */

import { fetchMarketJob, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { isMarketId } from "@/lib/market-jobs/pure";
import { glimtMarketAdvertOf, type GlimtMarketAdvert } from "./market-advert";

export async function loadGlimtMarketAdvert(id: string): Promise<GlimtMarketAdvert | null> {
  if (typeof id !== "string" || !isMarketId(id)) return null;
  const found = await fetchMarketJob(id, await previewTokenFromCookies());
  return found ? glimtMarketAdvertOf(found.job) : null;
}
