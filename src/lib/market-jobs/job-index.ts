/**
 * ORDER 711: the one list function the server and the browser share.
 *
 * /jobs used to wait for a new page from the server on every filter press. Now
 * the page loads one compact index of every open job once (GET /jobs/index.json),
 * and from then on the list, the number beside every option and the total are
 * worked out here, in the browser, with no request. The server renders the
 * first screen with the very same function, so a shared link and a crawler see
 * exactly the list a click would have shown.
 *
 * Pure and free of anything server-only: the rows arrive already drawn-ready
 * (an own job's address, picture and pay line are resolved on the server, in
 * job-list.ts), and nothing about a person is in them, only public advert facts.
 */
import {
  filterOptions,
  marketFacts,
  matches,
  ownFacts,
  paginate,
  searchMatches,
  sortFacts,
  type FilterOptions,
  type FilterState,
  type JobFacts,
  type Searchable,
} from "./filters";
import { capitalised, facetPillLabel, tradeName, type MarketLang } from "./i18n";
import type { MarketSiteCard } from "./types";

/** One of our own jobs, as its card draws it and its filters read it. */
export type OwnRow = {
  id: string;
  title: string;
  title_en: string | null;
  trade_no: string | null;
  category: string | null;
  location: string | null;
  country: string | null;
  /** The trade read from the title (lib/trades.ts), English. */
  tradeName: string | null;
  hourly_rate_offer: number | null;
  accommodation_provided: boolean | null;
  public_requires_norwegian: boolean | null;
  public_requires_dsb: boolean | null;
  industry: string | null;
  engagement: "staffing" | "recruitment" | null;
  published_at: string | null;
  created_at: string | null;
  public_views: number | null;
  public_likes: number | null;
  public_shares: number | null;
  /** /stilling/<slug>, or null when the job has no public page. */
  href: string | null;
  image: string;
  /** "card" when that picture is the drawn card with the job's words on it, which the list never draws as a photo. */
  image_kind?: "photo" | "card" | null;
  /** The pay as one line ("220 NOK/hour"), or null when the advert states none. */
  rate: string | null;
  /** ORDER 1284: the facts the new filter groups read (absent until RecOS sends them, ORDER 1277). */
  employment_type?: string | null;
  full_time?: boolean | null;
  hours_per_week?: number | null;
  experience_level_required?: string | null;
  required_certificates?: string[] | string | null;
  required_driver_licenses?: string[] | null;
  application_deadline?: string | null;
  apply_asap?: boolean | null;
  /** ORDER 1284: the county of the town and its point, from the place file on the server; null when the town is not in it. */
  county?: string | null;
  geo?: [number, number] | null;
  /** ORDER 1284: a paid "Fremhevet" advert's last day and when it was bought (the Sponsored box). */
  featured_until?: string | null;
  featured_purchased_at?: string | null;
};

/** What /jobs/index.json answers. */
export type JobIndex = {
  v: 1;
  own: OwnRow[];
  /** Market cards without `words` (the advert's text, only the server's search reads it). */
  market: MarketSiteCard[];
  privateTest: boolean;
  staff: boolean;
  /** The RecOS address, for a staff member's "Change picture" link. */
  ats: string;
};

export type IndexEntry = { kind: "own"; job: OwnRow } | { kind: "market"; card: MarketSiteCard };

export type IndexItem = Searchable & { entry: IndexEntry; tradeLabel: string | null; townLabel: string | null; countyLabel: string | null };

export type ListSelection = {
  /** The jobs of this page, in the chosen order. */
  entries: IndexEntry[];
  /** ORDER 1284: the promoted adverts of the Sponsored box above the list (at most 3, newest purchase first); never in `entries`. */
  sponsored: IndexEntry[];
  /** ORDER 1284: open jobs in the chosen country with no filter at all; 0 draws the "coming" block. */
  inCountry: number;
  /** Every job the search leaves, as facts, for the counts beside the options. */
  facts: JobFacts[];
  options: FilterOptions;
  shown: number;
  /** ORDER 955: the id of every job the choices leave, in the chosen order, before paging. Glimt holds exactly these. */
  ids: string[];
  page: number;
  pages: number;
};

/** The index's rows as list items, with the labels the filter column shows in this language. */
export function indexItems(own: readonly OwnRow[], market: readonly MarketSiteCard[], lang: MarketLang, now: number = Date.now()): IndexItem[] {
  const items: IndexItem[] = [];
  const countyOfTown = new Map<string, string>();
  const countyLabelOf = new Map<string, string>();
  for (const card of market) {
    const m = marketFacts(card, now);
    if (m.facts.town && m.facts.county) countyOfTown.set(m.facts.town, m.facts.county);
    const countyLabel = card.county ?? null;
    if (m.facts.county && countyLabel && !countyLabelOf.has(m.facts.county)) countyLabelOf.set(m.facts.county, countyLabel);
    items.push({ ...m, entry: { kind: "market", card }, tradeLabel: capitalised(tradeName(card.trade, lang)), townLabel: card.place, countyLabel });
  }
  for (const job of own) {
    const o = ownFacts(job, countyOfTown, now);
    const countyLabel = o.facts.county ? countyLabelOf.get(o.facts.county) ?? job.county ?? null : null;
    items.push({
      ...o,
      entry: { kind: "own", job },
      tradeLabel: job.tradeName ? facetPillLabel(job.tradeName, lang) : null,
      townLabel: (job.location ?? "").trim() || null,
      countyLabel,
    });
  }
  return items;
}

/**
 * The list for one set of choices: searched, filtered, sorted and cut into a
 * page, with the options of the filter column. `searched` replaces the word
 * and place search when the caller already knows which jobs it left (the
 * browser takes the server's answer for a search, which also read the
 * advert's full text).
 */
/** At most this many promoted adverts in the Sponsored box. */
export const SPONSORED_MAX = 3;

/**
 * ORDER 1284: the promoted adverts for the box above the list: a paid
 * "Fremhevet" advert still inside its days, newest purchase first, at most 3.
 */
export function sponsoredOf<T extends { entry: IndexEntry }>(items: readonly T[], now: number = Date.now()): T[] {
  const until = (i: T) => (i.entry.kind === "own" ? Date.parse(i.entry.job.featured_until ?? "") : NaN);
  const bought = (i: T) => (i.entry.kind === "own" ? Date.parse(i.entry.job.featured_purchased_at ?? "") || 0 : 0);
  return items
    .filter((i) => until(i) > now)
    .sort((a, b) => bought(b) - bought(a))
    .slice(0, SPONSORED_MAX);
}

export function selectList(items: readonly IndexItem[], s: FilterState, searched?: (item: IndexItem) => boolean, now: number = Date.now()): ListSelection {
  const options = filterOptions(
    items.map((i) => ({ ...i.facts, tradeLabel: i.tradeLabel, townLabel: i.townLabel, countyLabel: i.countyLabel })),
    s,
  );
  const keep = searched ?? ((i: IndexItem) => searchMatches(i.text, i.place, s.q, s.where));
  const left = items.filter(keep);
  const matching = left.filter((i) => matches(i.facts, s));
  // The box takes the promoted adverts the visitor's choices leave; they are not drawn again in the list.
  const sponsored = sponsoredOf(matching, now);
  const inBox = new Set(sponsored.map((i) => i.facts.id));
  const shownItems = sortFacts(
    matching.filter((i) => !inBox.has(i.facts.id)),
    s.sort,
  );
  const cut = paginate(shownItems, s.per, s.page);
  return {
    entries: cut.items.map((i) => i.entry),
    sponsored: sponsored.map((i) => i.entry),
    inCountry: s.country === "all" ? items.length : items.filter((i) => i.facts.country === s.country).length,
    facts: left.map((i) => i.facts),
    options,
    shown: shownItems.length,
    ids: shownItems.map((i) => i.facts.id),
    page: cut.page,
    pages: cut.pages,
  };
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/**
 * The answer of /jobs/index.json, or null when it is not one. Null makes the
 * page keep the server's list and its filters as page loads, exactly as before.
 */
export function parseJobIndex(body: unknown): JobIndex | null {
  if (!isObj(body) || body.v !== 1 || !Array.isArray(body.own) || !Array.isArray(body.market)) return null;
  const own = body.own.filter((r): r is OwnRow => isObj(r) && typeof r.id === "string" && typeof r.title === "string" && typeof r.image === "string");
  const market = body.market.filter((c): c is MarketSiteCard => isObj(c) && c.kind === "market" && typeof c.id === "string" && isObj(c.trade));
  return {
    v: 1,
    own,
    market,
    privateTest: body.privateTest === true,
    staff: body.staff === true,
    ats: typeof body.ats === "string" ? body.ats : "",
  };
}

/** Fetches the index once; null on any failure, never an empty list in its place. */
export async function loadJobIndex(url: string, fetcher: typeof fetch = fetch): Promise<JobIndex | null> {
  try {
    const res = await fetcher(url, { credentials: "same-origin" });
    if (!res.ok) return null;
    return parseJobIndex(await res.json());
  } catch {
    return null;
  }
}
