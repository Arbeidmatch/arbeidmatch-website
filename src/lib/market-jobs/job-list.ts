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
import { countryOf, searchMatches, slugify, type FilterOptions, type FilterState, type JobFacts } from "./filters";
import { indexItems, selectList, type IndexItem, type OwnRow } from "./job-index";
import { cityFor, distanceKm, pointOf, type NearCity } from "./place-points";
import type { MarketLang } from "./i18n";
import type { MarketSiteCard } from "./types";

export type ListEntry = { kind: "own"; job: PublicJob } | { kind: "market"; card: MarketSiteCard };

export type JobList = {
  /** The jobs of this page, in the chosen order. */
  entries: ListEntry[];
  /** ORDER 1284: the promoted adverts of the Sponsored box, never in `entries`. */
  sponsored: ListEntry[];
  /** ORDER 1284: open jobs in the chosen country before any filter; 0 draws "Jobs in <country> are coming". */
  inCountry: number;
  /** ORDER 1284: the city typed in City as the distance reads it; null for a county or an unknown name (the distance is then off). */
  near: NearCity | null;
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
  // ORDER 1284: the town's county and point from the place file, in the job's own country.
  const point = pointOf(job.location, countryOf(job.country));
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
    employment_type: job.employment_type ?? null,
    full_time: job.full_time ?? null,
    hours_per_week: job.hours_per_week ?? null,
    experience_level_required: job.experience_level_required ?? null,
    required_certificates: job.required_certificates ?? null,
    required_driver_licenses: job.required_driver_licenses ?? null,
    application_deadline: job.application_deadline ?? null,
    apply_asap: job.apply_asap ?? null,
    county: point?.county ?? null,
    geo: point ? [point.lat, point.lon] : null,
    featured_until: job.featured_until ?? null,
    featured_purchased_at: job.featured_purchased_at ?? null,
  };
}

/** ORDER 1284: a market card with the point of its town (every market advert is in Norway); null when the town is not in the place file. */
export function withGeo(card: MarketSiteCard): MarketSiteCard {
  const p = pointOf(card.place, "norway");
  return { ...card, geo: p ? [p.lat, p.lon] : null };
}

/** A market card as the index carries it: without the advert's words, which only the server's search reads, and with its town's point. */
export function marketRow(card: MarketSiteCard): MarketSiteCard {
  const { words: _words, ...rest } = withGeo(card);
  void _words;
  return rest;
}

function geoOf(i: IndexItem): [number, number] | null {
  return (i.entry.kind === "own" ? i.entry.job.geo : i.entry.card.geo) ?? null;
}

/**
 * ORDER 1284: the word and place search, with "Distance from the city": a
 * distance above "Only the city" replaces the literal place match by the
 * jobs within that many km of the city (its town matched by name still counts).
 * A job whose town is not in the place file matches only by name.
 */
export function placeSearch(s: Pick<FilterState, "q" | "where" | "distance" | "country">): { near: NearCity | null; keep: (i: IndexItem) => boolean } {
  const near = s.where ? cityFor(s.where, s.country) : null;
  if (!near || !s.distance) return { near, keep: (i) => searchMatches(i.text, i.place, s.q, s.where) };
  const km = s.distance;
  return {
    near,
    keep: (i) => {
      if (!searchMatches(i.text, i.place, s.q, "")) return false;
      if (searchMatches("", i.place, "", s.where)) return true;
      const g = geoOf(i);
      return g != null && distanceKm(near, { lat: g[0], lon: g[1] }) <= km;
    },
  };
}

/** How many jobs have a town the place file does not know (the report's number). */
export function unplacedCount(own: readonly OwnRow[], market: readonly MarketSiteCard[]): number {
  return own.filter((j) => (j.location ?? "").trim() && !j.geo).length + market.filter((c) => (c.place ?? "").trim() && !c.geo).length;
}

export function buildJobList(own: readonly PublicJob[], market: readonly MarketSiteCard[], s: FilterState, lang: MarketLang): JobList {
  const byId = new Map(own.map((j) => [j.id, j]));
  const search = placeSearch(s);
  const sel = selectList(indexItems(own.map(ownRow), s.distance ? market.map(withGeo) : market, lang), s, search.keep);
  const back = (e: (typeof sel.entries)[number]): ListEntry => (e.kind === "own" ? { kind: "own", job: byId.get(e.job.id)! } : e);
  return {
    entries: sel.entries.map(back),
    sponsored: sel.sponsored.map(back),
    inCountry: sel.inCountry,
    near: search.near,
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
