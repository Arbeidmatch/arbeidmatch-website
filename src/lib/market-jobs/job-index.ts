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
export function indexItems(own: readonly OwnRow[], market: readonly MarketSiteCard[], lang: MarketLang): IndexItem[] {
  const items: IndexItem[] = [];
  const countyOfTown = new Map<string, string>();
  const countyLabelOf = new Map<string, string>();
  for (const card of market) {
    const m = marketFacts(card);
    if (m.facts.town && m.facts.county) countyOfTown.set(m.facts.town, m.facts.county);
    const countyLabel = card.county ?? null;
    if (m.facts.county && countyLabel && !countyLabelOf.has(m.facts.county)) countyLabelOf.set(m.facts.county, countyLabel);
    items.push({ ...m, entry: { kind: "market", card }, tradeLabel: capitalised(tradeName(card.trade, lang)), townLabel: card.place, countyLabel });
  }
  for (const job of own) {
    const o = ownFacts(job, countyOfTown);
    const countyLabel = o.facts.county ? countyLabelOf.get(o.facts.county) ?? null : null;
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
export function selectList(items: readonly IndexItem[], s: FilterState, searched?: (item: IndexItem) => boolean): ListSelection {
  const options = filterOptions(
    items.map((i) => ({ ...i.facts, tradeLabel: i.tradeLabel, townLabel: i.townLabel, countyLabel: i.countyLabel })),
    s,
  );
  const keep = searched ?? ((i: IndexItem) => searchMatches(i.text, i.place, s.q, s.where));
  const left = items.filter(keep);
  const shownItems = sortFacts(
    left.filter((i) => matches(i.facts, s)),
    s.sort,
  );
  const cut = paginate(shownItems, s.per, s.page);
  return {
    entries: cut.items.map((i) => i.entry),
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
