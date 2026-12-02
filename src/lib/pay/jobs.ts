import { marketJobPath } from "@/lib/market-jobs/pure";
import type { MarketSiteCard } from "@/lib/market-jobs/types";

import type { PayJob } from "./types";

/** How many real jobs step 2 lists under the count. */
export const FIRST_JOBS = 3;

/**
 * Step 2's jobs (ORDER 697, step 10): the REAL open market jobs of the site's
 * own job list, grouped by the trade key RecOS names for each pay check trade
 * (jobTradeKey). Only open jobs; the count is the real count, never an example.
 */
export function payJobsFrom(cards: MarketSiteCard[], tradeKeys: (string | null)[]): Record<string, { count: number; first: PayJob[] }> {
  const wanted = new Set(tradeKeys.filter((k): k is string => Boolean(k)));
  const out: Record<string, { count: number; first: PayJob[] }> = {};
  for (const c of cards) {
    if (c.state !== "open" || !wanted.has(c.trade?.key)) continue;
    const slot = (out[c.trade.key] ??= { count: 0, first: [] });
    slot.count += 1;
    if (slot.first.length < FIRST_JOBS) {
      slot.first.push({ id: c.id, title: c.advertTitle?.trim() || c.title, place: c.place ?? c.zone ?? "", href: marketJobPath(c.id) });
    }
  }
  return out;
}
