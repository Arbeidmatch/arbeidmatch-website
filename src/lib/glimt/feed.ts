/**
 * GLIMT: THE SAME JOBS, DRAWN AS A FEED (ORDER 820).
 *
 * His question, 6 December 2026: "verziunea mobila este conectata la cea
 * desktop nu? adica nu incarcam sistemul aiurea?" It is: these rows are made
 * from the very list the desktop board renders (getBoard, fetchPublicJobs from
 * RecOS /api/public/jobs), on the same server render, with the same pay line
 * and the same employer line. Nothing here asks RecOS anything. Pure.
 */

import type { GlimtJobFacts } from "./rules";

/** The sign's own field: only the two answers RecOS gives; anything else is no sign, never a default. */
export function glimtEngagement(value: unknown): GlimtJob["engagement"] {
  return value === "staffing" || value === "recruitment" ? value : null;
}

/**
 * A job's role when its source names no trade: the title cut before the town, at the first
 * " - ", " (" or spaced en or em dash. Nothing is guessed; a title without a town stays whole.
 */
export function roleFromTitle(title: string): string {
  const cut = title.split(new RegExp(` ${String.fromCodePoint(0x2013)} | ${String.fromCodePoint(0x2014)} | - | \\(`))[0].trim();
  return cut || title.trim();
}

/** The role and its grouping key for a job: the trade the source gave, else the cleaned title. */
export function glimtRoleOf(trade: { label?: string | null; key?: string | null } | null | undefined, title: string): { role: string; roleKey: string } {
  const label = (trade?.label ?? "").trim();
  const role = label || roleFromTitle(title);
  const key = (trade?.key ?? "").trim() || role.toLowerCase();
  return { role, roleKey: key };
}

/** One Role option: its label, the key the filter holds, and how many jobs carry it. */
export type RoleOption = { name: string; value: string; n: number };

/**
 * Role (ORDER 956): one option per trade, whatever the town. Jobs are grouped by roleKey; the option is named
 * as most of its jobs name the role, with the number of jobs, largest first, then by name.
 */
export function roleOptions(jobs: readonly GlimtJob[]): RoleOption[] {
  const byKey = new Map<string, GlimtJob[]>();
  for (const j of jobs) byKey.set(j.roleKey, [...(byKey.get(j.roleKey) ?? []), j]);
  return [...byKey.entries()]
    .map(([value, list]) => ({ name: roleNamedMost(list), value, n: list.length }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

/** The feed's three filters; each holds the chosen value or null for "All". */
export type GlimtFilter = { city: string | null; role: string | null; industry: string | null };

/**
 * The jobs a filter list counts from (DEV-RK943C): every other chosen filter applies, the list's own does not,
 * so with Trondheim chosen the Role list offers only roles found in Trondheim, and the City list still offers
 * every city for the chosen role. `own` null applies all three (the feed itself). `keep` is the fit check.
 */
export function jobsMatching(
  jobs: readonly GlimtJob[],
  filter: GlimtFilter,
  own: keyof GlimtFilter | null = null,
  keep: (j: GlimtJob) => boolean = () => true,
): GlimtJob[] {
  return jobs.filter(
    (j) =>
      (own === "city" || !filter.city || cityParts(j.city).includes(filter.city)) &&
      (own === "role" || !filter.role || j.roleKey === filter.role) &&
      (own === "industry" || !filter.industry || j.industry === filter.industry) &&
      keep(j),
  );
}

function roleNamedMost(list: readonly GlimtJob[]): string {
  const seen = new Map<string, number>();
  for (const j of list) seen.set(j.role, (seen.get(j.role) ?? 0) + 1);
  return [...seen.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

/** The chip's and the Filters row's words for the chosen role (the filter holds its key). */
export function roleLabelOf(jobs: readonly GlimtJob[], key: string): string {
  const list = jobs.filter((j) => j.roleKey === key);
  return list.length ? roleNamedMost(list) : key;
}

export type GlimtJob = {
  id: string;
  slug: string;
  href: string;
  title: string;
  /** The trade alone ("Plasterer"), the heading beside the role arrow; the town stays on the place line (ORDER 956). */
  role: string;
  /** What the Role picker groups jobs by: the trade key, or the lower-cased role when the source gave none. */
  roleKey: string;
  industry: string;
  pay: string;
  /** The advert's hourly pay as a number when it states one, for the line in the visitor's money. */
  hourly: number | null;
  /** The town the job names; empty when it names none (DEV-CMWA7J: the country is never a city). */
  city: string;
  country: string;
  employer: string;
  facts: string[];
  photo: string;
  views: number;
  likes: number;
  shares: number;
  posted: string | null;
  reference: string | null;
  housing: string | null;
  rotation: string | null;
  contract: string | null;
  /** Who employs, as RecOS answers it (engagementFor): the sign on the picture. null = not known, no sign (ORDER 852). */
  engagement: "staffing" | "recruitment" | null;
  needs: string[];
  video: string | null;
  videoLink: string | null;
  fit: GlimtJobFacts | null;
  /** What the job page shows and the list already carries (8 December 2026): one screen of details, no second page. */
  shift: string | null;
  hours: string | null;
  travel: string | null;
  /** The Norwegian trade name beside the English title, as on the job page. */
  tradeNo: string | null;
  norwegianRequired: boolean;
  /** "Trade certificate", or "DSB certified" for the trades the law certifies: the job page's own line. */
  certificate: string;
  /** What happens after Apply, which depends on who employs (applyNextStep). */
  nextStep: string;
  /**
   * ORDER 860: set only on a public advert from the market (board PhonePublic), never on our own
   * jobs. Such an item is drawn with the sign "Public advert", a poster made of its own words in
   * place of a photo, and the button Recommend me; its presses go where the market job page sends them.
   */
  advert?: GlimtPublicAdvert;
};

/** The parts of a public advert that only its own card draws (ORDER 860, board PhonePublic). */
export type GlimtPublicAdvert = {
  /** The market job's id (M-...), the one its page and its counters go by. */
  id: string;
  /** The trade in large letters on the poster, in English. */
  trade: string;
  /** The place under it, as the advert names it; empty when it names none. */
  place: string;
  /** False when the advert names no pay, so its card carries the Glimt line for that (ORDER 962). */
  payStated: boolean;
  /** The category the poster takes its colour from (POSTER_TONES). */
  tone: GlimtTone;
};

export type GlimtTone = "building" | "electrical" | "industry" | "car" | "transport" | "cleaning";

/** The poster's two colours per category, the glow and the ground (board PhonePublic: gold on dark for building). */
export const POSTER_TONES: Record<GlimtTone, { glow: string; ground: string }> = {
  building: { glow: "#9C8040", ground: "#3A3020" },
  electrical: { glow: "#4C7BB0", ground: "#1C2E44" },
  industry: { glow: "#7C8794", ground: "#262D36" },
  car: { glow: "#A0583E", ground: "#3A2420" },
  transport: { glow: "#4E9474", ground: "#1C3A2E" },
  cleaning: { glow: "#4A9AA0", ground: "#1A3638" },
};

/**
 * The rest of the advert, which only the job's own record holds (the list does
 * not carry it): read once when Details opens, by the job's slug. Every field
 * is the advert's own; an absent one is null or empty and shows nothing.
 */
export type GlimtAdvert = {
  /** The advert's text in English when it carries both languages, else the text as it is. Sanitised in RecOS. */
  html: string | null;
  /** The Norwegian half, when the advert carries both. */
  htmlNo: string | null;
  start: string | null;
  employment: string | null;
  required: string[];
  preferred: string[];
  certificates: string[];
  skills: string[];
};

/** The trade's figures for Good to know, read from the approved pay check (RecOS pay-check data). */
export type GlimtPayFacts = {
  /** Per pay check trade key. Only a trade with a stored figure is here. */
  trades: Record<
    string,
    {
      label: string;
      legalCert: number | null;
      legalNoneYear: number | null;
      legalNoneNew: number | null;
      /** The pay check's own flag: a trade the construction minimum covers (PayTrade.building). */
      building: boolean;
      month: { low: number; median: number; high: number; year: number } | null;
      slug: string;
    }
  >;
  tax: { rate: number; ceiling: number; year: number } | null;
  eurNok: number | null;
  monthHours: number | null;
  /**
   * Whether /pay answers this visitor (DEV-SBY7V8): RecOS gave a pay check. While the owner's switch is
   * off it does not for a visitor, /pay is this site's 404, and Glimt shows no Check my pay to open it.
   */
  live: boolean;
};

/** "≈ 3 870 EUR/month before tax", or null when the advert or the rate gives no figure. Non-breaking spaces. */
export function payInEuro(hourly: number | null, pay: GlimtPayFacts): string | null {
  if (hourly == null || !pay.eurNok || !pay.monthHours) return null;
  const eur = Math.round((hourly * pay.monthHours) / pay.eurNok / 10) * 10;
  if (!Number.isFinite(eur) || eur <= 0) return null;
  return `≈ ${groupNb(eur)} EUR/month before tax`;
}

/**
 * The country by its name, as the phone boards of 8 December draw it ("Trondheim, Norway"):
 * a two-letter code from the job ("NO") becomes its English name; a name stays as written,
 * and a code nobody knows is shown as it came.
 */
export function countryName(country: string): string {
  const c = country.trim();
  if (!/^[A-Za-z]{2}$/.test(c)) return c;
  try {
    const name = new Intl.DisplayNames(["en"], { type: "region" }).of(c.toUpperCase());
    return name && name.toUpperCase() !== c.toUpperCase() && !/^unknown/i.test(name) ? name : c;
  } catch {
    return c;
  }
}

/** The place line: "Trondheim, Norway", or the country alone when the job names no town (DEV-CMWA7J). */
export function placeOf(job: { city: string; country: string }): string {
  const city = job.city.trim();
  const country = countryName(job.country);
  return city ? `${city}, ${country}` : country;
}

/**
 * City and Category picker options: one per distinct value, in the order the jobs first show it.
 * A job with no value has no option of its own (DEV-CMWA7J: "Norway" was listed as a city); it stays under "All".
 */
/**
 * His words, 17 December 2026 ("Choose a city amesteca orasele in loc sa fie cate un oras"): a job
 * placed in several towns ("Asker, Bærum, Nordre Follo, Oslo") is one row per town in the city list,
 * and choosing a town keeps every job that names it.
 */
export function cityParts(city: string | null | undefined): string[] {
  const parts = (city ?? "")
    .split(/\s*[,;/]\s*|\s+(?:og|and|&)\s+/u)
    .map((p) => p.trim())
    .filter(Boolean);
  return [...new Set(parts)];
}

/** The city list: one row per town, the most jobs first, then by name. */
export function cityOptions(jobs: readonly GlimtJob[]): { name: string; value: string; n: number }[] {
  const seen = new Map<string, number>();
  for (const j of jobs) for (const c of cityParts(j.city)) seen.set(c, (seen.get(c) ?? 0) + 1);
  return [...seen.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "nb"))
    .map(([name, n]) => ({ name, value: name, n }));
}

export function plainOptions(jobs: readonly GlimtJob[], val: (j: GlimtJob) => string): { name: string; value: string; n: number }[] {
  return [...new Set(jobs.map(val))].filter((name) => name.trim() !== "").map((name) => ({ name, value: name, n: jobs.filter((j) => val(j) === name).length }));
}

/** 48 710 with a non-breaking space, so a figure never splits over two lines. */
export function groupNb(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
