/**
 * ORDER 689: the job list for one address, put together on the server: our own
 * jobs and the market jobs, searched, filtered, sorted and cut into a page,
 * with the options of the filter column and the facts it counts with.
 */
import type { PublicJob } from "@/lib/jobs-fetch";
import { TRADES, tradeFromTitle } from "@/lib/trades";
import {
  filterOptions,
  marketFacts,
  matches,
  ownFacts,
  paginate,
  searchMatches,
  slugify,
  sortFacts,
  type FilterOptions,
  type FilterState,
  type JobFacts,
  type Searchable,
} from "./filters";
import { capitalised, facetPillLabel, tradeName, type MarketLang } from "./i18n";
import type { MarketSiteCard } from "./types";

export type ListEntry = { kind: "own"; job: PublicJob } | { kind: "market"; card: MarketSiteCard };

export type JobList = {
  /** The jobs of this page, in the chosen order. */
  entries: ListEntry[];
  /** Every job the search leaves, as facts, for the counts beside the options. */
  facts: JobFacts[];
  options: FilterOptions;
  shown: number;
  page: number;
  pages: number;
};

type Item = Searchable & { entry: ListEntry; tradeLabel: string | null; townLabel: string | null; countyLabel: string | null };

export function buildJobList(own: readonly PublicJob[], market: readonly MarketSiteCard[], s: FilterState, lang: MarketLang): JobList {
  const items: Item[] = [];
  const countyOfTown = new Map<string, string>();
  for (const card of market) {
    const m = marketFacts(card);
    if (m.facts.town && m.facts.county) countyOfTown.set(m.facts.town, m.facts.county);
    items.push({ ...m, entry: { kind: "market", card }, tradeLabel: capitalised(tradeName(card.trade, lang)), townLabel: card.place, countyLabel: card.county ?? null });
  }
  for (const job of own) {
    const trade = tradeFromTitle(job.title);
    const o = ownFacts({ ...job, tradeName: trade }, countyOfTown);
    const countyLabel = o.facts.county ? items.find((i) => i.facts.county === o.facts.county)?.countyLabel ?? null : null;
    items.push({ ...o, entry: { kind: "own", job }, tradeLabel: trade ? facetPillLabel(trade, lang) : null, townLabel: (job.location ?? "").trim() || null, countyLabel });
  }

  const options = filterOptions(
    items.map((i) => ({ ...i.facts, tradeLabel: i.tradeLabel, townLabel: i.townLabel, countyLabel: i.countyLabel })),
    s,
  );
  const searched = items.filter((i) => searchMatches(i.text, i.place, s.q, s.where));
  const shownItems = sortFacts(
    searched.filter((i) => matches(i.facts, s)),
    s.sort,
  );
  const cut = paginate(shownItems, s.per, s.page);
  return {
    entries: cut.items.map((i) => i.entry),
    facts: searched.map((i) => i.facts),
    options,
    shown: shownItems.length,
    page: cut.page,
    pages: cut.pages,
  };
}

/**
 * "Get new jobs by e-mail": the existing job newsletter sign-up, with the
 * chosen trade carried along when it is one the sign-up offers.
 */
export function newsletterHref(s: Pick<FilterState, "trade">): string {
  const trade = s.trade.length === 1 ? TRADES.find((t) => slugify(t.name) === s.trade[0]) : undefined;
  return trade ? `/newsletter?trade=${encodeURIComponent(trade.name)}#candidates` : "/newsletter#candidates";
}
