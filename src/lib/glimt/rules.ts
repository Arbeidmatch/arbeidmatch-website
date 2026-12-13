/**
 * GLIMT: THE RULES THE FEED RUNS IN THE BROWSER (ORDER 820, approved mockup of
 * 6 December 2026, docs/mockups/glimt-2026-12-06 in the RecOS repo).
 *
 * 1. Which jobs might fit a visitor, from his five answers and what each job
 *    asks (the job side is worked out in RecOS, glimt-facts.ts, and arrives on
 *    the job as `glimt`). A job might fit only when the trade family matches,
 *    the years asked are met (more is never a minus) and he can work in the
 *    language asked; with neither English nor Norwegian nothing fits. A
 *    requirement the advert does not state never filters; being in Norway and
 *    the D-number filter only when the advert asks for them.
 * 2. Where the Glimt cards sit between the jobs: the prescreening card after
 *    the 4th job, Good to know after the 12th and then every 15 jobs, at most
 *    4 in a visit, never two in a row (the numbers come from RecOS settings).
 *
 * Pure: nothing here is sent anywhere.
 */

export type GlimtJobFacts = {
  /** The pay check's trade key, for the Good to know figures; absent from an older RecOS. */
  trade_key?: string | null;
  trade_label: string | null;
  trade_family: string | null;
  years_required: number | null;
  language: "english" | "norwegian" | null;
  needs_d_number: boolean;
  needs_norway: boolean;
};

export type GlimtTrade = { label: string; family: string | null };

export type GlimtCards = { fit_after: number; facts_after: number; facts_every: number; max_cards: number };
export const GLIMT_CARD_DEFAULTS: GlimtCards = { fit_after: 4, facts_after: 12, facts_every: 15, max_cards: 4 };

export type PhoneJobView = "list" | "cards" | "compact" | "glimt";

export type GlimtMeta = { phone_view: PhoneJobView; cards: GlimtCards; trades: GlimtTrade[] };

export type Years = "lt1" | "1to3" | "gt3";
export type WorkLanguage = "english" | "norwegian" | "both" | "neither";

export type GlimtAnswers = {
  trade: string;
  family: string | null;
  years: Years;
  in_norway: boolean;
  d_number: boolean;
  language: WorkLanguage;
};

export type FitTag = "fits" | "almost" | "language" | "other_trade";

/** The words the visitor sees: the mockup's, never the internal labels. */
export const FIT_TAG_TEXT: Record<FitTag, string> = {
  fits: "Might fit you",
  almost: "Almost",
  language: "Language",
  other_trade: "Other trade",
};

/** The least number of years each answer stands for: "More than 3" meets a job that asks for 3. */
const YEARS_FLOOR: Record<Years, number> = { lt1: 0, "1to3": 1, gt3: 3 };

/** Words that name no trade by themselves: two roles are not the same because both end in "worker". */
const GENERIC = new Set(["worker", "workers", "operator", "assistant", "helper", "technician", "installer", "fitter", "builder", "general", "skilled", "senior", "junior"]);

const roleWords = (label: string) =>
  label
    .toLowerCase()
    .split(/[^a-zÀ-ɏ]+/)
    .filter((w) => w.length >= 4 && !GENERIC.has(w));

/**
 * His report, 8 December 2026: "cand un candidat spune ca este un rol anume, nu trebuie sa i dea ca
 * fit joburi de alte roluri". The family alone made a tiler fit the plasterer and the bricklayer
 * jobs (all three are one family). The role itself decides: the same word, or, inside one family,
 * two names of one role that share their stem (Tiler and Tile setter, Car mechanic and Car mechanics).
 */
function sameTrade(a: GlimtAnswers, job: GlimtJobFacts): boolean {
  const x = a.trade.trim().toLowerCase();
  const y = (job.trade_label ?? "").trim().toLowerCase();
  if (!x || !y) return false;
  if (x === y) return true;
  if (!a.family || !job.trade_family || a.family !== job.trade_family) return false;
  const mine = roleWords(x);
  const theirs = roleWords(y);
  return mine.some((m) => theirs.some((t) => m.slice(0, 4) === t.slice(0, 4)));
}

function speaksJobLanguage(a: GlimtAnswers, job: GlimtJobFacts): boolean {
  if (a.language === "neither") return false;
  if (job.language === "english") return a.language === "english" || a.language === "both";
  if (job.language === "norwegian") return a.language === "norwegian" || a.language === "both";
  return true;
}

export function fitTag(a: GlimtAnswers, job: GlimtJobFacts): FitTag {
  if (!sameTrade(a, job)) return "other_trade";
  if (!speaksJobLanguage(a, job)) return "language";
  if (job.years_required != null && YEARS_FLOOR[a.years] < job.years_required) return "almost";
  if (job.needs_d_number && !a.d_number) return "almost";
  if (job.needs_norway && !a.in_norway) return "almost";
  return "fits";
}

export function mightFit(a: GlimtAnswers, job: GlimtJobFacts): boolean {
  return fitTag(a, job) === "fits";
}

const ROLE_ORDER: Record<string, number> = { fits: 0, almost: 1, language: 2 };

/**
 * His words, 12 December 2026: after the visitor picks a role, the result is only that role's jobs.
 * Rows of another role and adverts with no verdict are left out; fits first, then almost, then
 * language, the feed's own order kept inside each group.
 */
export function roleResultRows<T extends { fit?: GlimtJobFacts | null }>(a: GlimtAnswers, jobs: T[]): Array<{ j: T; tag: FitTag }> {
  const rows: Array<{ j: T; tag: FitTag }> = [];
  for (const j of jobs) {
    if (!j.fit) continue;
    const tag = fitTag(a, j.fit);
    if (tag !== "other_trade") rows.push({ j, tag });
  }
  return rows.map((r, i) => ({ r, i })).sort((x, y) => ROLE_ORDER[x.r.tag] - ROLE_ORDER[y.r.tag] || x.i - y.i).map((x) => x.r);
}

export type Slot = { kind: "job"; index: number } | { kind: "fit" } | { kind: "facts"; afterJob: number };

/**
 * The feed's order: the jobs with the cards between them. A card is placed
 * after the n-th job only when a job follows it, never right after another
 * card (it moves one job on), and no more than max_cards in all.
 */
export function placeCards(jobCount: number, cards: GlimtCards, show: boolean): Slot[] {
  const after = new Map<number, "fit" | "facts">();
  if (show && cards.max_cards > 0) {
    const wanted: Array<{ at: number; kind: "fit" | "facts" }> = [{ at: cards.fit_after, kind: "fit" }];
    for (let at = cards.facts_after; at < jobCount; at += Math.max(2, cards.facts_every)) wanted.push({ at, kind: "facts" });
    wanted.sort((x, y) => x.at - y.at);
    for (const w of wanted) {
      if (after.size >= cards.max_cards) break;
      let at = w.at;
      while (after.has(at) || after.has(at - 1) || after.has(at + 1)) at += 1;
      if (at < 1 || at >= jobCount) continue;
      after.set(at, w.kind);
    }
  }
  const out: Slot[] = [];
  for (let i = 0; i < jobCount; i++) {
    out.push({ kind: "job", index: i });
    const card = after.get(i + 1);
    if (card === "fit") out.push({ kind: "fit" });
    if (card === "facts") out.push({ kind: "facts", afterJob: i });
  }
  return out;
}

/** How many jobs a computer shows on one screen (ORDER 857, boards Main, Two and Four). */
export type PerPage = 1 | 2 | 4;
export const PER_PAGE_KEY = "am.glimt.perPage";

export function parsePerPage(raw: unknown): PerPage {
  const n = Number(raw);
  return n === 2 || n === 4 ? n : 1;
}

/** One screen of the feed: one or more jobs side by side (indexes into the shown jobs), or a Glimt card. */
export type Screen = { kind: "jobs"; items: number[] } | { kind: "fit" } | { kind: "facts"; afterJob: number };

/**
 * The feed cut into screens (ORDER 857). One per page keeps the feed's own order, a job a
 * screen, as on the phone. Two or four per page, as boards Two, Four and Video draw it: a job
 * with a video always stands alone and comes first, then a screen of 2 or 4 jobs with a picture
 * (or a public advert's poster), then the next video job, as long as there are any; no job is
 * skipped. A Glimt card keeps the whole screen and comes after the screen in which its job count
 * is reached, never two cards in a row.
 */
export function screensFor(slots: Slot[], isVideo: readonly boolean[], perPage: PerPage): Screen[] {
  if (perPage === 1) return slots.map((s): Screen => (s.kind === "job" ? { kind: "jobs", items: [s.index] } : s));
  const order: number[] = [];
  const cards: Array<{ at: number; card: Exclude<Slot, { kind: "job" }> }> = [];
  for (const s of slots) {
    if (s.kind === "job") order.push(s.index);
    else cards.push({ at: order.length, card: s });
  }
  const videos = order.filter((i) => isVideo[i]);
  const pictures = order.filter((i) => !isVideo[i]);
  const out: Screen[] = [];
  let v = 0;
  let p = 0;
  let seen = 0;
  let c = 0;
  const push = (items: number[]) => {
    out.push({ kind: "jobs", items });
    seen += items.length;
    if (c < cards.length && cards[c].at <= seen) out.push(cards[c++].card);
  };
  while (v < videos.length || p < pictures.length) {
    if (v < videos.length) push([videos[v++]]);
    if (p < pictures.length) {
      push(pictures.slice(p, p + perPage));
      p += perPage;
    }
  }
  return out;
}

/** The answers as RecOS's registration gate takes them (glimt-prescreen.ts). */
export function prescreenForGate(a: GlimtAnswers): Record<string, unknown> {
  return { trade: a.trade, years: a.years, in_norway: a.in_norway, d_number: a.d_number, language: a.language };
}

/** The pills on the result and on the FROM YOUR CHECK card. */
export function answerPills(a: GlimtAnswers): string[] {
  const years = { lt1: "under 1 year", "1to3": "1 to 3 years", gt3: "over 3 years" }[a.years];
  const lang = { english: "Works in English", norwegian: "Works in Norwegian", both: "English and Norwegian", neither: "No English or Norwegian yet" }[a.language];
  return [`${a.trade} · ${years}`, a.in_norway ? "In Norway now" : "Not in Norway now", a.d_number ? "Has a D-number" : "No D-number yet", lang];
}

const STORE_KEY = "am.glimt.check";

/** Kept for this browser tab only, so the registration can carry them; nothing leaves the device until he registers. */
export function saveAnswers(a: GlimtAnswers): void {
  try {
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify(a));
  } catch {
    // A browser that refuses storage still shows the result; the registration then has no card.
  }
}

export function readAnswers(): GlimtAnswers | null {
  try {
    return parseAnswers(JSON.parse(window.sessionStorage.getItem(STORE_KEY) ?? "null"));
  } catch {
    return null;
  }
}

export function parseAnswers(raw: unknown): GlimtAnswers | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const years = ["lt1", "1to3", "gt3"].includes(String(o.years)) ? (o.years as Years) : null;
  const language = ["english", "norwegian", "both", "neither"].includes(String(o.language)) ? (o.language as WorkLanguage) : null;
  const trade = typeof o.trade === "string" ? o.trade.trim().slice(0, 80) : "";
  if (!trade || !years || !language || typeof o.in_norway !== "boolean" || typeof o.d_number !== "boolean") return null;
  return { trade, family: typeof o.family === "string" ? o.family : null, years, in_norway: o.in_norway, d_number: o.d_number, language };
}

/**
 * The answers on the registration address, beside `source` (ORDER 820, DO 9:
 * the same road that carries the source). Trade, years, Norway, D-number and
 * language, joined by "~"; no name, no address, nothing that identifies him.
 */
export function encodeCheck(a: GlimtAnswers): string {
  return [a.trade.replace(/~/g, " "), a.years, a.in_norway ? "1" : "0", a.d_number ? "1" : "0", a.language].join("~");
}

export function decodeCheck(raw: string | null | undefined): GlimtAnswers | null {
  const parts = String(raw ?? "").split("~");
  if (parts.length !== 5) return null;
  const [trade, years, here, dnr, language] = parts;
  if (!["0", "1"].includes(here) || !["0", "1"].includes(dnr)) return null;
  return parseAnswers({ trade, years, in_norway: here === "1", d_number: dnr === "1", language });
}
