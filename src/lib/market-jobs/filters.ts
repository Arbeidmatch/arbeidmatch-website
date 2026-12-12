/**
 * ORDER 689: the filters of the public job list, from the mockup he approved
 * (docs/mockups/job-board-filters-2026-12-01.html in RecOS).
 *
 * Pure, and shared by the server (which renders the list for the address) and
 * the filter column in the browser (which counts the options live, and the
 * phone sheet's "Show N jobs" before it is applied). Every choice lives in the
 * address, so a filtered list can be bookmarked, sent, reloaded and reached
 * with Back.
 */
import type { MarketSiteCard } from "./types";

/** The same slug as the trade and town pages (jobs-facets.ts), kept here so the browser need not load the board. */
export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Off since 8 December 2026 (the owner removed the pay filter); the matching code stays for a later return. */
export const PAY_FILTER_READ: boolean = false;

export type PayUnit = "hour" | "month" | "year";
export type SortKey = "new" | "apply" | "pos";
export type LanguageOption = "english" | "norwegian";
export type KindOption = "permanent" | "temporary";
export type ApplyOption = "date" | "asap";

export const PER_PAGE_CHOICES = [10, 20, 50, 100] as const;
export const PER_PAGE_DEFAULT = 20;
/** A full-time year, for comparing one stated sum in whichever unit the visitor chose. */
export const HOURS_PER_YEAR = 1950;
export const MONTHS_PER_YEAR = 12;

export type FilterState = {
  trade: string[];
  county: string[];
  town: string[];
  language: LanguageOption[];
  experience: boolean;
  kind: KindOption[];
  fullTime: boolean;
  housing: boolean;
  apply: ApplyOption[];
  many: boolean;
  unit: PayUnit;
  from: number | null;
  to: number | null;
  /** "Also show jobs where pay is agreed with the employer", on unless the address says agreed=0. */
  agreed: boolean;
  q: string;
  where: string;
  sort: SortKey;
  per: number;
  page: number;
};

export const EMPTY_FILTERS: FilterState = {
  trade: [],
  county: [],
  town: [],
  language: [],
  experience: false,
  kind: [],
  fullTime: false,
  housing: false,
  apply: [],
  many: false,
  // His word, 8 December 2026: per hour by default; nearly every advert states its pay per hour.
  unit: "hour",
  from: null,
  to: null,
  agreed: true,
  q: "",
  where: "",
  sort: "new",
  per: PER_PAGE_DEFAULT,
  page: 1,
};

/** What one job offers the filters; the same shape for our own jobs and market jobs. */
export type JobFacts = {
  id: string;
  market: boolean;
  trade: string | null;
  town: string | null;
  county: string | null;
  english: boolean;
  norwegian: boolean;
  experience: boolean;
  kind: KindOption | null;
  fullTime: boolean;
  housing: boolean;
  applyDate: string | null;
  asap: boolean;
  /** Null when the job does not say (our own jobs): "More than one position" does not match it. */
  positions: number | null;
  payMin: number | null;
  payMax: number | null;
  payUnit: PayUnit | null;
  posted: number;
};

/** The filters' groups, each counted with itself left out. */
export type Group = "trade" | "place" | "language" | "experience" | "kind" | "fullTime" | "housing" | "pay" | "apply" | "many";

/* --------------------------------------------------------------- address */

type Params = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  return ((Array.isArray(v) ? v[0] : v) ?? "").trim();
}

function list<T extends string>(v: string | string[] | undefined, allowed?: readonly T[]): T[] {
  const raw = (Array.isArray(v) ? v : [v ?? ""]).flatMap((s) => s.split(","));
  const out: T[] = [];
  for (const r of raw) {
    const s = slugify(r) as T;
    if (s && (!allowed || allowed.includes(s)) && !out.includes(s)) out.push(s);
  }
  return out;
}

function amount(v: string | string[] | undefined): number | null {
  const s = first(v).replace(/[\s.,]/g, "");
  if (!/^\d{1,9}$/.test(s)) return null;
  return Number(s);
}

/**
 * The address as filters. The old ?search=, ?location= and ?english=1 keep
 * working: they are the word search, the place search and "English works".
 */
export function parseFilters(params: Params): FilterState {
  const employment = list(params.employment, ["permanent", "temporary", "full-time", "housing"] as const);
  const language = list(params.language, ["english", "norwegian"] as const);
  if (first(params.english) === "1" && !language.includes("english")) language.push("english");
  const sort = first(params.sort);
  const per = Number(first(params.per));
  const page = Number(first(params.page));
  const unit = first(params.unit);
  return {
    trade: list(params.trade),
    county: list(params.county),
    town: list(params.town),
    language,
    experience: first(params.experience) === "1",
    kind: employment.filter((e): e is KindOption => e === "permanent" || e === "temporary"),
    fullTime: employment.includes("full-time"),
    housing: employment.includes("housing"),
    apply: list(params.apply, ["date", "asap"] as const),
    many: first(params.positions) === "many",
    unit: unit === "year" || unit === "month" ? unit : "hour",
    // 8 December 2026: the pay range is no longer offered, so an address that still carries one filters nothing.
    from: PAY_FILTER_READ ? amount(params.from) : null,
    to: PAY_FILTER_READ ? amount(params.to) : null,
    agreed: PAY_FILTER_READ ? first(params.agreed) !== "0" : true,
    q: first(params.q) || first(params.search),
    where: first(params.where) || first(params.location),
    sort: sort === "apply" || sort === "pos" ? sort : "new",
    per: (PER_PAGE_CHOICES as readonly number[]).includes(per) ? per : PER_PAGE_DEFAULT,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The filters as the address's query, in a fixed order; defaults are left out. */
export function filtersQuery(s: FilterState, extra: Record<string, string | null | undefined> = {}): URLSearchParams {
  const q = new URLSearchParams();
  if (s.q) q.set("q", s.q);
  if (s.where) q.set("where", s.where);
  if (s.trade.length) q.set("trade", s.trade.join(","));
  if (s.county.length) q.set("county", s.county.join(","));
  if (s.town.length) q.set("town", s.town.join(","));
  if (s.language.length) q.set("language", s.language.join(","));
  if (s.experience) q.set("experience", "1");
  const employment = [...s.kind, ...(s.fullTime ? ["full-time"] : []), ...(s.housing ? ["housing"] : [])];
  if (employment.length) q.set("employment", employment.join(","));
  if (s.apply.length) q.set("apply", s.apply.join(","));
  if (s.many) q.set("positions", "many");
  if (s.from != null || s.to != null) {
    q.set("unit", s.unit);
    if (s.from != null) q.set("from", String(s.from));
    if (s.to != null) q.set("to", String(s.to));
  }
  if (!s.agreed) q.set("agreed", "0");
  if (s.sort !== "new") q.set("sort", s.sort);
  if (s.per !== PER_PAGE_DEFAULT) q.set("per", String(s.per));
  if (s.page > 1) q.set("page", String(s.page));
  for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
  return q;
}

export function filtersHref(path: string, s: FilterState, extra: Record<string, string | null | undefined> = {}): string {
  const q = filtersQuery(s, extra).toString();
  return q ? `${path}?${q}` : path;
}

/** A choice changed: back to the first page, the rest kept. */
export function withChange(s: FilterState, change: Partial<FilterState>): FilterState {
  return { ...s, ...change, page: "page" in change ? (change.page ?? 1) : 1 };
}

/** Any choice that narrows the list (not the sort, the page or the page size). */
export function chosenCount(s: FilterState): number {
  return (
    s.trade.length +
    s.county.length +
    s.town.length +
    s.language.length +
    (s.experience ? 1 : 0) +
    s.kind.length +
    (s.fullTime ? 1 : 0) +
    (s.housing ? 1 : 0) +
    s.apply.length +
    (s.many ? 1 : 0) +
    (payOn(s) ? 1 : 0)
  );
}

export function payOn(s: Pick<FilterState, "from" | "to">): boolean {
  return s.from != null || s.to != null;
}

export function clearedFilters(s: FilterState): FilterState {
  return { ...EMPTY_FILTERS, sort: s.sort, per: s.per };
}

/* ------------------------------------------------------------ matching */

/** One sum in another unit, a full-time year being 1950 hours and 12 months. */
export function convertPay(value: number, from: PayUnit, to: PayUnit): number {
  const perYear = from === "hour" ? value * HOURS_PER_YEAR : from === "month" ? value * MONTHS_PER_YEAR : value;
  return to === "hour" ? perYear / HOURS_PER_YEAR : to === "month" ? perYear / MONTHS_PER_YEAR : perYear;
}

/** The job's stated pay overlaps the visitor's range; a job without a stated sum passes only with "agreed" on. */
export function payMatches(f: Pick<JobFacts, "payMin" | "payMax" | "payUnit">, s: Pick<FilterState, "unit" | "from" | "to" | "agreed">): boolean {
  if (!payOn(s)) return true;
  if (f.payMin == null || f.payMax == null || !f.payUnit) return s.agreed;
  const lo = convertPay(f.payMin, f.payUnit, s.unit);
  const hi = convertPay(f.payMax, f.payUnit, s.unit);
  if (s.from != null && hi < s.from) return false;
  if (s.to != null && lo > s.to) return false;
  return true;
}

/** The job has this one option of a group. */
export function hasOption(f: JobFacts, group: Group, value: string): boolean {
  switch (group) {
    case "trade":
      return f.trade === value;
    case "place":
      return value.startsWith("county:") ? f.county === value.slice(7) : f.town === value;
    case "language":
      return value === "english" ? f.english : f.norwegian;
    case "experience":
      return f.experience;
    case "kind":
      return f.kind === value;
    case "fullTime":
      return f.fullTime;
    case "housing":
      return f.housing;
    case "apply":
      return value === "date" ? Boolean(f.applyDate) : f.asap;
    case "many":
      return (f.positions ?? 0) >= 2;
    default:
      return true;
  }
}

/** The places chosen, as the values hasOption reads: "county:<slug>" and town slugs. */
export function placeValues(s: Pick<FilterState, "county" | "town">): string[] {
  return [...s.county.map((c) => `county:${c}`), ...s.town];
}

/**
 * The job passes every chosen group but `skip`. Options within a group are
 * either-or; groups are all-of. A county takes all its towns.
 */
export function matches(f: JobFacts, s: FilterState, skip?: Group): boolean {
  const any = (group: Group, values: readonly string[]) => values.some((v) => hasOption(f, group, v));
  if (skip !== "trade" && s.trade.length && !any("trade", s.trade)) return false;
  const places = placeValues(s);
  if (skip !== "place" && places.length && !any("place", places)) return false;
  if (skip !== "language" && s.language.length && !any("language", s.language)) return false;
  if (skip !== "experience" && s.experience && !f.experience) return false;
  if (skip !== "kind" && s.kind.length && !any("kind", s.kind)) return false;
  if (skip !== "fullTime" && s.fullTime && !f.fullTime) return false;
  if (skip !== "housing" && s.housing && !f.housing) return false;
  if (skip !== "apply" && s.apply.length && !any("apply", s.apply)) return false;
  if (skip !== "many" && s.many && !hasOption(f, "many", "")) return false;
  if (skip !== "pay" && !payMatches(f, s)) return false;
  return true;
}

/** How many jobs one option gives with the other groups as they are (its own group left out). */
export function optionCount(items: readonly JobFacts[], s: FilterState, group: Group, value: string): number {
  let n = 0;
  for (const f of items) if (matches(f, s, group) && hasOption(f, group, value)) n++;
  return n;
}

/** How many jobs keep their place only because "pay agreed" is ticked. */
export function agreedCount(items: readonly JobFacts[], s: FilterState): number {
  let n = 0;
  for (const f of items) if (f.payMin == null && matches(f, s, "pay")) n++;
  return n;
}

/* ---------------------------------------------------------------- search */

function fold(value: string): string {
  return value.toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae").replace(/å/g, "a").normalize("NFD").replace(/\p{Diacritic}/gu, "").trim();
}

/**
 * The two search fields: the word in the title, the trade, the employer's own
 * title and the advert's text (the phone's one field also finds a place), and
 * the place in the town, county and area.
 */
export function searchMatches(text: string, place: string, q: string, where: string): boolean {
  const t = fold(text);
  const p = fold(place);
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.every((w) => t.includes(w) || p.includes(w))) return false;
  const loc = fold(where);
  return !loc || p.includes(loc);
}

/* ------------------------------------------------------------- the list */

export type Searchable = { facts: JobFacts; text: string; place: string };

export function marketFacts(card: MarketSiteCard): Searchable {
  const town = card.place ? slugify(card.place) : null;
  const county = card.county ? slugify(card.county) : null;
  const unit = card.payUnit === "hour" || card.payUnit === "month" || card.payUnit === "year" ? card.payUnit : null;
  const posted = card.postedAt ? Date.parse(card.postedAt) : NaN;
  return {
    facts: {
      id: card.id,
      market: true,
      trade: slugify(card.trade.en) || null,
      town: town || null,
      county: county || null,
      english: card.englishWorks === true,
      norwegian: card.norwegianRequired === true,
      experience: card.experienceInsteadOfCertificate === true,
      kind: card.employmentKind === "permanent" ? "permanent" : card.employmentKind === "temporary" || card.employmentKind === "seasonal" ? "temporary" : null,
      fullTime: card.employmentExtent === "full_time",
      housing: card.housingMentioned === true,
      applyDate: card.applyByDate ?? null,
      asap: card.applyAsap === true,
      positions: Number.isFinite(card.positions) ? card.positions : null,
      payMin: unit && typeof card.payMin === "number" ? card.payMin : null,
      payMax: unit && typeof card.payMax === "number" ? card.payMax : null,
      payUnit: unit && typeof card.payMin === "number" ? unit : null,
      posted: Number.isFinite(posted) ? posted : 0,
    },
    text: [card.title, card.trade.en, card.trade.no, card.advertTitle ?? "", card.words ?? ""].join(" "),
    place: [card.place ?? "", card.county ?? "", card.zone ?? ""].join(" "),
  };
}

/** Our own job, with the facts it has; a fact only market adverts carry is never claimed for it. */
export type OwnFactsInput = {
  id: string;
  title: string;
  title_en?: string | null;
  trade_no?: string | null;
  category: string | null;
  location: string | null;
  tradeName: string | null;
  hourly_rate_offer: number | null;
  accommodation_provided: boolean | null;
  public_requires_norwegian?: boolean | null;
  published_at: string | null;
  created_at: string | null;
};

export function ownFacts(job: OwnFactsInput, countyOfTown: ReadonlyMap<string, string>): Searchable {
  const where = (job.location ?? "").trim();
  const town = where && where.toLowerCase() !== "norway" ? slugify(where) : null;
  const posted = Date.parse(job.published_at ?? job.created_at ?? "");
  const rate = typeof job.hourly_rate_offer === "number" && Number.isFinite(job.hourly_rate_offer) && job.hourly_rate_offer > 0 ? job.hourly_rate_offer : null;
  return {
    facts: {
      id: job.id,
      market: false,
      trade: job.tradeName ? slugify(job.tradeName) : null,
      town,
      county: town ? countyOfTown.get(town) ?? null : null,
      english: false,
      norwegian: job.public_requires_norwegian === true,
      experience: false,
      kind: null,
      fullTime: false,
      housing: job.accommodation_provided === true,
      applyDate: null,
      asap: false,
      positions: null,
      payMin: rate,
      payMax: rate,
      payUnit: rate != null ? "hour" : null,
      posted: Number.isFinite(posted) ? posted : 0,
    },
    text: [job.title, job.title_en ?? "", job.trade_no ?? "", job.category ?? "", job.tradeName ?? ""].join(" "),
    place: where,
  };
}

/** The list in the chosen order: our own jobs first, then market jobs; within each group newest first, closing soonest, or most positions. */
export function sortFacts<T extends { facts: JobFacts }>(items: readonly T[], sort: SortKey): T[] {
  const out = [...items];
  out.sort((a, b) => {
    const x = a.facts;
    const y = b.facts;
    // Own jobs (market: false) always precede market jobs regardless of sort key.
    const ownFirst = (x.market ? 1 : 0) - (y.market ? 1 : 0);
    if (ownFirst) return ownFirst;
    if (sort === "apply") {
      const d = (x.applyDate ?? "9999-99-99").localeCompare(y.applyDate ?? "9999-99-99");
      if (d) return d;
    }
    if (sort === "pos") {
      const d = (y.positions ?? 0) - (x.positions ?? 0);
      if (d) return d;
    }
    return y.posted - x.posted;
  });
  return out;
}

export function paginate<T>(items: readonly T[], per: number, page: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / per));
  const p = Math.min(Math.max(1, page), pages);
  return { items: items.slice((p - 1) * per, p * per), page: p, pages };
}

/* -------------------------------------------------------------- options */

export type PlaceOption = { county: string | null; countyLabel: string | null; towns: Array<{ value: string; label: string }> };

export type FilterOptions = {
  trades: Array<{ value: string; label: string }>;
  places: PlaceOption[];
  language: LanguageOption[];
  experience: boolean;
  kind: KindOption[];
  fullTime: boolean;
  housing: boolean;
  apply: ApplyOption[];
  many: boolean;
};

/**
 * The options offered: only those that give a job with nothing else chosen
 * (no empty pages), biggest first. A choice already in the address is always
 * kept, so it can be removed. Healthcare is not a domain of ours and never an
 * option, whatever an advert says (his words, 1 December 2026).
 */
export function filterOptions(
  items: ReadonlyArray<JobFacts & { tradeLabel?: string | null; townLabel?: string | null; countyLabel?: string | null }>,
  chosen: FilterState,
): FilterOptions {
  const tally = (key: (f: (typeof items)[number]) => string | null) => {
    const m = new Map<string, number>();
    for (const f of items) {
      const k = key(f);
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  };
  const label = new Map<string, string>();
  for (const f of items) {
    if (f.trade && f.tradeLabel && (!label.has(`t:${f.trade}`) || f.market)) label.set(`t:${f.trade}`, f.tradeLabel);
    if (f.town && f.townLabel) label.set(`p:${f.town}`, f.townLabel);
    if (f.county && f.countyLabel) label.set(`c:${f.county}`, f.countyLabel);
  }
  const byCount = (m: Map<string, number>, prefix: string) =>
    [...m.entries()].sort((a, b) => b[1] - a[1] || (label.get(prefix + a[0]) ?? a[0]).localeCompare(label.get(prefix + b[0]) ?? b[0])).map(([k]) => k);

  const tradeTally = tally((f) => (f.trade && !EXCLUDED_TRADE.test(f.trade) ? f.trade : null));
  for (const t of chosen.trade) if (!tradeTally.has(t) && !EXCLUDED_TRADE.test(t)) tradeTally.set(t, 0);
  const trades = byCount(tradeTally, "t:").map((value) => ({ value, label: label.get(`t:${value}`) ?? value }));

  const countyTally = tally((f) => f.county);
  for (const c of chosen.county) if (!countyTally.has(c)) countyTally.set(c, 0);
  const townTally = tally((f) => f.town);
  for (const t of chosen.town) if (!townTally.has(t)) townTally.set(t, 0);
  const countyOf = new Map<string, string | null>();
  for (const f of items) if (f.town && (f.county || !countyOf.has(f.town))) countyOf.set(f.town, f.county);
  const towns = byCount(townTally, "p:");
  const places: PlaceOption[] = byCount(countyTally, "c:").map((county) => ({
    county,
    countyLabel: label.get(`c:${county}`) ?? county,
    towns: towns.filter((t) => countyOf.get(t) === county).map((value) => ({ value, label: label.get(`p:${value}`) ?? value })),
  }));
  const loose = towns.filter((t) => !countyOf.get(t));
  if (loose.length) places.push({ county: null, countyLabel: null, towns: loose.map((value) => ({ value, label: label.get(`p:${value}`) ?? value })) });

  const some = (fn: (f: JobFacts) => boolean) => items.some(fn);
  return {
    trades,
    places,
    language: (["english", "norwegian"] as const).filter((v) => chosen.language.includes(v) || some((f) => hasOption(f, "language", v))),
    experience: chosen.experience || some((f) => f.experience),
    kind: (["permanent", "temporary"] as const).filter((v) => chosen.kind.includes(v) || some((f) => f.kind === v)),
    fullTime: chosen.fullTime || some((f) => f.fullTime),
    housing: chosen.housing || some((f) => f.housing),
    apply: (["date", "asap"] as const).filter((v) => chosen.apply.includes(v) || some((f) => hasOption(f, "apply", v))),
    many: chosen.many || some((f) => hasOption(f, "many", "")),
  };
}

/** Healthcare trades, which are never an option (no domain of ours). */
const EXCLUDED_TRADE = /^(health|helse|nurse|sykepleier|care|omsorg)/;
