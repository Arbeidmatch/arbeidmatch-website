/**
 * ORDER 689: the job list for one address, put together on the server: our own
 * jobs and the market jobs, searched, filtered, sorted and cut into a page,
 * with the options of the filter column and the facts it counts with.
 *
 * ORDER 711: the work itself is selectList (job-index.ts), the same function the
 * browser runs on /jobs/index.json, so the first screen and every later press
 * give the same list. This side turns our own jobs into the index's rows, which
 * needs the server (the job's address and picture come from jobs-fetch).
 */
import { jobCardImage, jobUrl, rateLine, type PublicJob } from "@/lib/jobs-fetch";
import { TRADES, tradeFromTitle } from "@/lib/trades";
import { slugify, type FilterOptions, type FilterState, type JobFacts } from "./filters";
import { indexItems, selectList, type OwnRow } from "./job-index";
import type { MarketLang } from "./i18n";
import type { MarketSiteCard } from "./types";

export type ListEntry = { kind: "own"; job: PublicJob } | { kind: "market"; card: MarketSiteCard };

export type JobList = {
  /** The jobs of this page, in the chosen order. */
  entries: ListEntry[];
  /** Every job the search leaves, as facts, for the counts beside the options. */
  facts: JobFacts[];
  options: FilterOptions;
  shown: number;
  /** ORDER 955: every job the choices leave, in order, for Glimt's first paint. */
  ids: string[];
  page: number;
  pages: number;
};

/** One of our own jobs as an index row: the public facts its card and filters use, nothing else. */
export function ownRow(job: PublicJob): OwnRow {
  return {
    id: job.id,
    title: job.title,
    title_en: job.title_en ?? null,
    trade_no: job.trade_no ?? null,
    category: job.category,
    location: job.location,
    country: job.country,
    tradeName: tradeFromTitle(job.title),
    hourly_rate_offer: job.hourly_rate_offer,
    accommodation_provided: job.accommodation_provided,
    public_requires_norwegian: job.public_requires_norwegian ?? null,
    public_requires_dsb: job.public_requires_dsb ?? null,
    industry: job.industry ?? null,
    engagement: job.engagement ?? null,
    published_at: job.published_at,
    created_at: job.created_at,
    public_views: job.public_views,
    public_likes: job.public_likes,
    public_shares: job.public_shares ?? null,
    href: jobUrl(job),
    image: jobCardImage(job),
    image_kind: job.image_kind === "card" ? "card" : "photo",
    rate: rateLine(job),
  };
}

/** A market card as the index carries it: without the advert's words, which only the server's search reads. */
export function marketRow(card: MarketSiteCard): MarketSiteCard {
  const { words: _words, ...rest } = card;
  void _words;
  return rest;
}

export function buildJobList(own: readonly PublicJob[], market: readonly MarketSiteCard[], s: FilterState, lang: MarketLang): JobList {
  const byId = new Map(own.map((j) => [j.id, j]));
  const sel = selectList(indexItems(own.map(ownRow), market, lang), s);
  return {
    entries: sel.entries.map((e): ListEntry => (e.kind === "own" ? { kind: "own", job: byId.get(e.job.id)! } : e)),
    facts: sel.facts,
    options: sel.options,
    shown: sel.shown,
    ids: sel.ids,
    page: sel.page,
    pages: sel.pages,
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
