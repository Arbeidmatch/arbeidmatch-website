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
/** ORDER 1284: "rec" (Recommended) is the default: our staffing jobs, then our recruitment jobs, then market adverts. */
export type SortKey = "rec" | "new" | "apply" | "pos";
export type LanguageOption = "english" | "norwegian";
/** ORDER 1284: the kinds of employment FINN offers that fit our trades. */
export type KindOption = "permanent" | "temporary" | "project" | "seasonal" | "apprentice";
/** "3d" and "7d" (ORDER 1284): the deadline falls within 3 days, within a week. "date" (has a deadline) stays readable from older links. */
export type ApplyOption = "date" | "asap" | "3d" | "7d";
export type CountryOption = "all" | "norway" | "denmark" | "sweden";
export type JobCountry = Exclude<CountryOption, "all">;
export type EmployerOption = "arbeidmatch" | "partner" | "local";
export type HoursOption = "full" | "part";
export type LevelOption = "none" | "some" | "experienced" | "lead";
/** "experience" is the older "Experience counts instead of a trade certificate" (?experience=1). */
export type QualOption = "fagbrev" | "experience" | "licence" | "hms";

export const COUNTRIES: readonly JobCountry[] = ["norway", "denmark", "sweden"];
export const KINDS: readonly KindOption[] = ["permanent", "temporary", "project", "seasonal", "apprentice"];
export const LEVELS: readonly LevelOption[] = ["none", "some", "experienced", "lead"];
export const QUALS: readonly QualOption[] = ["fagbrev", "experience", "licence", "hms"];
export const EMPLOYERS: readonly EmployerOption[] = ["arbeidmatch", "partner", "local"];
/** "Distance from the city": 0 is "Only the city". */
export const DISTANCES = [0, 10, 25, 50, 100] as const;
export type Distance = (typeof DISTANCES)[number];

export const PER_PAGE_CHOICES = [10, 20, 50, 100] as const;
export const PER_PAGE_DEFAULT = 20;
/** A full-time year, for comparing one stated sum in whichever unit the visitor chose. */
export const HOURS_PER_YEAR = 1950;
export const MONTHS_PER_YEAR = 12;

export type FilterState = {
  /** ORDER 1284: one country, or all three (the default). */
  country: CountryOption;
  /** ORDER 1284: published or first seen since midnight, Oslo time. */
  newToday: boolean;
  trade: string[];
  county: string[];
  town: string[];
  /** ORDER 1284: km around the city typed in City; 0 matches the place by name, as before. */
  distance: Distance;
  employer: EmployerOption[];
  language: LanguageOption[];
  kind: KindOption[];
  hours: HoursOption[];
  level: LevelOption[];
  qual: QualOption[];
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
  country: "all",
  newToday: false,
  trade: [],
  county: [],
  town: [],
  distance: 0,
  employer: [],
  language: [],
  kind: [],
  hours: [],
  level: [],
  qual: [],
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
  sort: "rec",
  per: PER_PAGE_DEFAULT,
  page: 1,
};

/** What one job offers the filters; the same shape for our own jobs and market jobs. */
export type JobFacts = {
  id: string;
  market: boolean;
  /** ORDER 1284: where the job is; market adverts are all in Norway. */
  country: JobCountry;
  /** Published or first seen since midnight, Oslo time, when the facts were read. */
  newToday: boolean;
  /** Who employs: us (staffing), our network partner (our recruitment), a local employer (market adverts). Null when nobody said. */
  employer: EmployerOption | null;
  /** Our staffing 0, our recruitment 1, our other adverts 2, market adverts 3: the Recommended order. */
  rank: number;
  trade: string | null;
  town: string | null;
  county: string | null;
  english: boolean;
  norwegian: boolean;
  /** Each a fact the job states; a job that states nothing matches none of them. */
  kind: KindOption | null;
  hours: HoursOption | null;
  level: LevelOption | null;
  quals: QualOption[];
  housing: boolean;
  applyDate: string | null;
  asap: boolean;
  /** The deadline is today or within 3, within 7 days (Oslo dates). */
  closes3: boolean;
  closes7: boolean;
  /** Null when the job does not say (our own jobs): "More than one position" does not match it. */
  positions: number | null;
  payMin: number | null;
  payMax: number | null;
  payUnit: PayUnit | null;
  posted: number;
};

/** The filters' groups, each counted with itself left out. */
export type Group = "country" | "newToday" | "trade" | "place" | "employer" | "language" | "kind" | "hours" | "level" | "qual" | "housing" | "pay" | "apply" | "many";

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
  const employment = list(params.employment, ["permanent", "temporary", "full-time", "part-time", "housing"] as const);
  const language = list(params.language, ["english", "norwegian"] as const);
  if (first(params.english) === "1" && !language.includes("english")) language.push("english");
  const sort = first(params.sort);
  const per = Number(first(params.per));
  const page = Number(first(params.page));
  const unit = first(params.unit);
  const country = slugify(first(params.country));
  const distance = Number(first(params.distance));
  // ORDER 1284: the kinds live in ?type=; the older ?employment=temporary keeps meaning temporary or seasonal.
  const kind = list(params.type, KINDS);
  const addKind = (k: KindOption) => {
    if (!kind.includes(k)) kind.push(k);
  };
  if (employment.includes("permanent")) addKind("permanent");
  if (employment.includes("temporary")) {
    addKind("temporary");
    addKind("seasonal");
  }
  const qual = list(params.qualification, QUALS);
  if (first(params.experience) === "1" && !qual.includes("experience")) qual.push("experience");
  const hours: HoursOption[] = [];
  if (employment.includes("full-time")) hours.push("full");
  if (employment.includes("part-time")) hours.push("part");
  return {
    country: (COUNTRIES as readonly string[]).includes(country) ? (country as JobCountry) : "all",
    newToday: first(params.published) === "today",
    trade: list(params.trade),
    county: list(params.county),
    town: list(params.town),
    distance: (DISTANCES as readonly number[]).includes(distance) ? (distance as Distance) : 0,
    employer: list(params.employer, EMPLOYERS),
    language,
    kind,
    hours,
    level: list(params.level, LEVELS),
    qual,
    housing: employment.includes("housing"),
    apply: list(params.apply, ["date", "asap", "3d", "7d"] as const),
    many: first(params.positions) === "many",
    unit: unit === "year" || unit === "month" ? unit : "hour",
    // 8 December 2026: the pay range is no longer offered, so an address that still carries one filters nothing.
    from: PAY_FILTER_READ ? amount(params.from) : null,
    to: PAY_FILTER_READ ? amount(params.to) : null,
    agreed: PAY_FILTER_READ ? first(params.agreed) !== "0" : true,
    q: first(params.q) || first(params.search),
    where: first(params.where) || first(params.location),
    sort: sort === "apply" || sort === "pos" || sort === "new" ? sort : "rec",
    per: (PER_PAGE_CHOICES as readonly number[]).includes(per) ? per : PER_PAGE_DEFAULT,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The filters as the address's query, in a fixed order; defaults are left out. */
export function filtersQuery(s: FilterState, extra: Record<string, string | null | undefined> = {}): URLSearchParams {
  const q = new URLSearchParams();
  if (s.q) q.set("q", s.q);
  if (s.where) q.set("where", s.where);
  if (s.country !== "all") q.set("country", s.country);
  if (s.distance) q.set("distance", String(s.distance));
  if (s.newToday) q.set("published", "today");
  if (s.trade.length) q.set("trade", s.trade.join(","));
  if (s.county.length) q.set("county", s.county.join(","));
  if (s.town.length) q.set("town", s.town.join(","));
  if (s.employer.length) q.set("employer", s.employer.join(","));
  if (s.language.length) q.set("language", s.language.join(","));
  if (s.kind.length) q.set("type", s.kind.join(","));
  if (s.level.length) q.set("level", s.level.join(","));
  if (s.qual.includes("experience")) q.set("experience", "1");
  const qual = s.qual.filter((v) => v !== "experience");
  if (qual.length) q.set("qualification", qual.join(","));
  const employment = [...(s.hours.includes("full") ? ["full-time"] : []), ...(s.hours.includes("part") ? ["part-time"] : []), ...(s.housing ? ["housing"] : [])];
  if (employment.length) q.set("employment", employment.join(","));
  if (s.apply.length) q.set("apply", s.apply.join(","));
  if (s.many) q.set("positions", "many");
  if (s.from != null || s.to != null) {
    q.set("unit", s.unit);
    if (s.from != null) q.set("from", String(s.from));
    if (s.to != null) q.set("to", String(s.to));
  }
  if (!s.agreed) q.set("agreed", "0");
  if (s.sort !== "rec") q.set("sort", s.sort);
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
    (s.country !== "all" ? 1 : 0) +
    (s.newToday ? 1 : 0) +
    s.trade.length +
    s.county.length +
    s.town.length +
    (s.distance ? 1 : 0) +
    s.employer.length +
    s.language.length +
    s.kind.length +
    s.hours.length +
    s.level.length +
    s.qual.length +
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
    case "country":
      return value === "all" || f.country === value;
    case "newToday":
      return f.newToday;
    case "trade":
      return f.trade === value;
    case "place":
      return value.startsWith("county:") ? f.county === value.slice(7) : f.town === value;
    case "employer":
      return f.employer === value;
    case "language":
      return value === "english" ? f.english : f.norwegian;
    case "kind":
      return f.kind === value;
    case "hours":
      return f.hours === value;
    case "level":
      return f.level === value;
    case "qual":
      return f.quals.includes(value as QualOption);
    case "housing":
      return f.housing;
    case "apply":
      return value === "date" ? Boolean(f.applyDate) : value === "3d" ? f.closes3 : value === "7d" ? f.closes7 : f.asap;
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
  if (skip !== "country" && s.country !== "all" && f.country !== s.country) return false;
  if (skip !== "newToday" && s.newToday && !f.newToday) return false;
  if (skip !== "trade" && s.trade.length && !any("trade", s.trade)) return false;
  const places = placeValues(s);
  if (skip !== "place" && places.length && !any("place", places)) return false;
  if (skip !== "employer" && s.employer.length && !any("employer", s.employer)) return false;
  if (skip !== "language" && s.language.length && !any("language", s.language)) return false;
  if (skip !== "kind" && s.kind.length && !any("kind", s.kind)) return false;
  if (skip !== "hours" && s.hours.length && !any("hours", s.hours)) return false;
  if (skip !== "level" && s.level.length && !any("level", s.level)) return false;
  if (skip !== "qual" && s.qual.length && !any("qual", s.qual)) return false;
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

/* ORDER 1284: the facts the new groups read, from what each job states. */

/** The calendar date in Oslo (yyyy-mm-dd) of a moment. */
export function osloDate(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

/** Whole days from today in Oslo to a yyyy-mm-dd deadline; null when there is none. */
export function daysUntil(deadline: string | null | undefined, now: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline ?? "");
  if (!m) return null;
  const [y, mo, d] = osloDate(now).split("-").map(Number);
  return Math.round((Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(y, mo - 1, d)) / 86_400_000);
}

/** A job's country as the filter names it; nothing said reads as Norway, where every market advert and almost every job of ours is. */
export function countryOf(raw: string | null | undefined): JobCountry {
  const v = fold(raw ?? "");
  if (/^(dk|denmark|danmark)$/.test(v)) return "denmark";
  if (/^(se|sweden|sverige)$/.test(v)) return "sweden";
  return "norway";
}

/**
 * The kind of employment, from the advert's own word (FINN's engagement:
 * Fast, Vikariat, Engasjement, Prosjekt, Sesong, Feriejobb, Laerling) or from
 * the value RecOS stores. "Annet" and anything unknown is no kind at all.
 */
export function kindOf(raw: string | null | undefined): KindOption | null {
  const v = fold(raw ?? "");
  if (!v) return null;
  if (/^(fast|permanent)/.test(v)) return "permanent";
  if (/^(vikariat|engasjement|temporary|substitute|vikar)/.test(v)) return "temporary";
  if (/^(prosjekt|project)/.test(v)) return "project";
  if (/^(sesong|feriejobb|seasonal|summer|sommer)/.test(v)) return "seasonal";
  if (/^(laerling|apprentice)/.test(v)) return "apprentice";
  return null;
}

/** The experience the job asks for, from the level it states; a job that states none matches none. */
export function levelOf(raw: string | null | undefined): LevelOption | null {
  const v = fold(raw ?? "");
  if (!v) return null;
  if (/(foreman|lead|leder|formann|manager|supervisor|bas\b)/.test(v)) return "lead";
  if (/^(none|no[ _-]?experience|ingen|entry|0)/.test(v)) return "none";
  if (/^(some|junior|litt|1)/.test(v)) return "some";
  if (/^(experienced|senior|erfaren|expert)/.test(v)) return "experienced";
  return null;
}

/** "Full time" or "Part time" from a stated extent, or from the hours a week a job of ours states. */
function hoursOf(fullTime: boolean | null | undefined, perWeek: number | null | undefined): HoursOption | null {
  if (fullTime === true) return "full";
  if (fullTime === false) return "part";
  if (typeof perWeek === "number" && Number.isFinite(perWeek) && perWeek > 0) return perWeek >= 35 ? "full" : "part";
  return null;
}

function closes(deadline: string | null | undefined, now: number, within: number): boolean {
  const d = daysUntil(deadline, now);
  return d != null && d >= 0 && d <= within;
}

function textList(v: unknown): string {
  return Array.isArray(v) ? v.filter((x) => typeof x === "string").join(" ") : typeof v === "string" ? v : "";
}

export function marketFacts(card: MarketSiteCard, now: number = Date.now()): Searchable {
  const town = card.place ? slugify(card.place) : null;
  const county = card.county ? slugify(card.county) : null;
  const unit = card.payUnit === "hour" || card.payUnit === "month" || card.payUnit === "year" ? card.payUnit : null;
  const posted = card.postedAt ? Date.parse(card.postedAt) : NaN;
  const quals: QualOption[] = [];
  if (card.qualifications?.tradeCertificate === true) quals.push("fagbrev");
  if (card.experienceInsteadOfCertificate === true) quals.push("experience");
  if (card.qualifications?.drivingLicence === true) quals.push("licence");
  if (card.qualifications?.safetyCourses === true) quals.push("hms");
  const applyDate = card.applyByDate ?? null;
  return {
    facts: {
      id: card.id,
      market: true,
      country: "norway",
      newToday: Number.isFinite(posted) && osloDate(posted) === osloDate(now),
      employer: "local",
      rank: 3,
      trade: slugify(card.trade.en) || null,
      town: town || null,
      county: county || null,
      english: card.englishWorks === true,
      norwegian: card.norwegianRequired === true,
      // The advert's own word when RecOS sends it (Project apart from Temporary); else the kind it already sends.
      kind: kindOf(card.engagement) ?? kindOf(card.employmentKind),
      hours: card.employmentExtent === "full_time" ? "full" : card.employmentExtent === "part_time" ? "part" : null,
      level: levelOf(card.experienceLevel),
      quals,
      housing: card.housingMentioned === true,
      applyDate,
      asap: card.applyAsap === true,
      closes3: closes(applyDate, now, 3),
      closes7: closes(applyDate, now, 7),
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
  country?: string | null;
  engagement?: "staffing" | "recruitment" | null;
  /** ORDER 1284: the county of the job's town, read from the place file on the server; null when the town is not in it. */
  county?: string | null;
  /** ORDER 1277 sends these from RecOS; until then they are absent and the job matches none of their options. */
  employment_type?: string | null;
  full_time?: boolean | null;
  hours_per_week?: number | null;
  experience_level_required?: string | null;
  required_certificates?: string[] | string | null;
  required_driver_licenses?: string[] | null;
  application_deadline?: string | null;
  apply_asap?: boolean | null;
};

export function ownFacts(job: OwnFactsInput, countyOfTown: ReadonlyMap<string, string>, now: number = Date.now()): Searchable {
  const where = (job.location ?? "").trim();
  const town = where && where.toLowerCase() !== "norway" ? slugify(where) : null;
  const posted = Date.parse(job.published_at ?? job.created_at ?? "");
  const rate = typeof job.hourly_rate_offer === "number" && Number.isFinite(job.hourly_rate_offer) && job.hourly_rate_offer > 0 ? job.hourly_rate_offer : null;
  const certs = fold(textList(job.required_certificates));
  const quals: QualOption[] = [];
  if (/(fagbrev|trade certificate|svennebrev)/.test(certs)) quals.push("fagbrev");
  if (Array.isArray(job.required_driver_licenses) && job.required_driver_licenses.some((l) => typeof l === "string" && l.trim())) quals.push("licence");
  if (/(hms|safety)/.test(certs)) quals.push("hms");
  const deadline = job.application_deadline ? osloDate(Date.parse(job.application_deadline)) : null;
  const employer: EmployerOption | null = job.engagement === "staffing" ? "arbeidmatch" : job.engagement === "recruitment" ? "partner" : null;
  return {
    facts: {
      id: job.id,
      market: false,
      country: countryOf(job.country),
      newToday: Number.isFinite(posted) && osloDate(posted) === osloDate(now),
      employer,
      rank: employer === "arbeidmatch" ? 0 : employer === "partner" ? 1 : 2,
      trade: job.tradeName ? slugify(job.tradeName) : null,
      town,
      county: town ? countyOfTown.get(town) ?? (job.county ? slugify(job.county) : null) : null,
      english: false,
      norwegian: job.public_requires_norwegian === true,
      kind: kindOf(job.employment_type),
      hours: hoursOf(job.full_time, job.hours_per_week),
      level: levelOf(job.experience_level_required),
      quals,
      housing: job.accommodation_provided === true,
      applyDate: deadline,
      asap: job.apply_asap === true,
      closes3: closes(deadline, now, 3),
      closes7: closes(deadline, now, 7),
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

/**
 * The list in the chosen order: our own jobs first, then market jobs; within each group newest first, closing soonest, or most positions.
 * ORDER 1284, Recommended (the default): our staffing jobs, then our recruitment jobs, then our other adverts, then market adverts, each newest first.
 */
export function sortFacts<T extends { facts: JobFacts }>(items: readonly T[], sort: SortKey): T[] {
  const out = [...items];
  out.sort((a, b) => {
    const x = a.facts;
    const y = b.facts;
    if (sort === "rec") {
      const r = x.rank - y.rank;
      if (r) return r;
    }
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
  newToday: boolean;
  employer: EmployerOption[];
  language: LanguageOption[];
  kind: KindOption[];
  hours: HoursOption[];
  level: LevelOption[];
  qual: QualOption[];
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
  const offered = <T extends string>(group: Group, values: readonly T[], picked: readonly T[]) => values.filter((v) => picked.includes(v) || some((f) => hasOption(f, group, v)));
  return {
    trades,
    places,
    newToday: chosen.newToday || some((f) => f.newToday),
    employer: offered("employer", EMPLOYERS, chosen.employer),
    language: offered<LanguageOption>("language", ["english", "norwegian"], chosen.language),
    kind: offered("kind", KINDS, chosen.kind),
    hours: offered<HoursOption>("hours", ["full", "part"], chosen.hours),
    level: offered("level", LEVELS, chosen.level),
    qual: offered("qual", QUALS, chosen.qual),
    housing: chosen.housing || some((f) => f.housing),
    // "Has a deadline" is drawn only for an older link that still carries it.
    apply: offered<ApplyOption>("apply", ["3d", "7d", "asap"], chosen.apply).concat(chosen.apply.includes("date") ? ["date"] : []),
    many: chosen.many || some((f) => hasOption(f, "many", "")),
  };
}

/** Healthcare trades, which are never an option (no domain of ours). */
const EXCLUDED_TRADE = /^(health|helse|nurse|sykepleier|care|omsorg)/;
