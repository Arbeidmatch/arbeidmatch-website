import type { Cert, Currency, Experience, PayLine, PayPayload, PayResult, PayTrade } from "./types";

/**
 * The pay check's page logic (ORDER 697), free of React and the network so the
 * tests can drive it: the flow of the questions, the formatting, the comparison
 * with a typed pay and the lines of "How this is calculated". Every figure comes
 * from the RecOS payload; nothing here computes a pay figure of its own except
 * the comparison, a copy of compareWithHome in RecOS src/lib/pay-check/calc.ts.
 */

export type PayLang = "en" | "no";
export type Level = "Professional" | "Intermediate" | "Basic" | "None";
export const LEVELS: readonly Level[] = ["Professional", "Intermediate", "Basic", "None"];

/** /info-salary/<slug>: a trade key with hyphens, as an advert link writes it. */
export function tradeSlug(key: string): string {
  return key.replace(/_/g, "-");
}

export function tradeBySlug(payload: PayPayload, slug: string | undefined | null): PayTrade | null {
  if (!slug || !/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  return payload.trades.find((t) => tradeSlug(t.key) === slug) ?? null;
}

/**
 * Check my pay on a market job (his words, 17 December 2026): the pay check for the
 * job's trade, opened in a new tab, so the figures never read as this employer's
 * conditions. /info-salary/<trade> when a pay trade is the job's trade, else /info-salary.
 */
export function payHrefForJobTrade(payload: PayPayload, jobTradeKey: string | null | undefined, lang: PayLang): string {
  const trade = jobTradeKey ? payload.trades.find((t) => t.jobTradeKey === jobTradeKey) : undefined;
  const path = trade ? `/info-salary/${tradeSlug(trade.key)}` : "/info-salary";
  return lang === "no" ? `${path}?lang=no` : path;
}

export const comboKey = (cert: Cert, exp: Experience) => `${cert}|${exp}`;

export function resultFor(trade: PayTrade, cert: Cert, exp: Experience): PayResult | null {
  return trade.results[comboKey(cert, exp)] ?? null;
}

/** The fields in the order the trades come, each with its offered trades. */
export function fieldsOf(payload: PayPayload): { field: string; trades: PayTrade[] }[] {
  const out: { field: string; trades: PayTrade[] }[] = [];
  for (const t of payload.trades) {
    let f = out.find((x) => x.field === t.field);
    if (!f) out.push((f = { field: t.field, trades: [] }));
    f.trades.push(t);
  }
  return out;
}

/* ---------------------------------------------------------------- format */

/** Kroner with ore as the source states them: 260,45; a whole sum stays whole. */
export function k2(v: number): string {
  const r = Math.round(v * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(".", ",");
}

/** A count of hours as plain as the source writes it: 37.5 in English, 37,5 in Norwegian. */
export function dec(v: number, lang: PayLang): string {
  const t = String(Math.round(v * 100) / 100);
  return lang === "no" ? t.replace(".", ",") : t;
}

/** A whole sum with thousands grouped: 43,840 in English, 43 840 in Norwegian. */
export function nf(n: number, lang: PayLang): string {
  return Math.round(n).toLocaleString(lang === "no" ? "nb-NO" : "en-US");
}

/** The slip's big figure: whole kroner, and the ore apart. */
export function bigParts(v: number): { whole: number; ore: string } {
  const r = Math.round(v * 100) / 100;
  return { whole: Math.floor(r), ore: Number.isInteger(r) ? "" : r.toFixed(2).slice(-2) };
}

/** The week behind a month: the month's hours times 12 over 52 (37.5 for 162.5). */
export function weekHours(monthHours: number): number {
  return Math.round(((monthHours * 12) / 52) * 100) / 100;
}

/* ------------------------------------------------------------ comparison */

export type Comparison =
  | { kind: "none" }
  | { kind: "zero" }
  | { kind: "times"; times: number; netInCurrency: number }
  | { kind: "close"; middle: boolean; amountInCurrency: number };

/**
 * The comparison with what the person types, in the browser only; the typed pay
 * never leaves it. Close to or above the net (the net under 1.1 times the typed
 * pay): what the middle of the trade pays instead of a multiplier. A copy of
 * compareWithHome in RecOS src/lib/pay-check/calc.ts.
 */
export function compareWithHome(r: PayResult, homeInCurrency: number, nokPerUnit: number): Comparison {
  if (!Number.isFinite(homeInCurrency) || homeInCurrency < 0) return { kind: "none" };
  if (homeInCurrency === 0) return { kind: "zero" };
  const net = r.net && "amount" in r.net ? r.net.amount : null;
  if (net === null || !(nokPerUnit > 0)) return { kind: "none" };
  const netIn = net / nokPerUnit;
  if (netIn / homeInCurrency < 1.1) {
    const middle = r.kind === "legal" && r.medianNet !== null;
    return { kind: "close", middle, amountInCurrency: (middle ? (r.medianNet as number) : net) / nokPerUnit };
  }
  return { kind: "times", times: Math.round((netIn / homeInCurrency) * 10) / 10, netInCurrency: netIn };
}

/** What the person typed, read as a number; empty is "not typed". */
export function typedPay(raw: string): number | null {
  const t = raw.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/* ------------------------------------------------------------------ flow */

/** The questions in order: field, trade, experience, certificate, English, Norwegian. */
export const QUESTIONS = ["field", "trade", "exp", "cert", "eng", "nor"] as const;
export type QuestionKey = (typeof QUESTIONS)[number];
/** The result screen comes after the sixth question. */
export const RESULT_Q = QUESTIONS.length;

export type FlowState = {
  /** 0: the pay; 1: the jobs. Sign-up and profile are the site's existing registration. */
  step: 0 | 1;
  /** -1: the blank slip; 0..5: a question; 6: the result. */
  q: number;
  /** Came in with the trade chosen (/pay/<trade>): four questions instead of six. */
  given: boolean;
  field: string;
  trade: string;
  exp: Experience;
  cert: Cert;
  eng: Level;
  nor: Level;
  touched: Partial<Record<QuestionKey, boolean>>;
  /** What the person types as current pay: in this state only, never sent anywhere. */
  home: string;
  cur: Currency;
  zone: number;
  drive: "own" | "employer";
  tools: boolean;
  how: boolean;
  acc: string;
};

export function initialState(payload: PayPayload, given: PayTrade | null): FlowState {
  const first = given ?? payload.trades[0];
  return {
    step: 0,
    q: -1,
    given: Boolean(given),
    field: first?.field ?? "",
    trade: first?.key ?? "",
    exp: "6plus",
    cert: "own",
    eng: "Intermediate",
    nor: "None",
    touched: given ? { field: true, trade: true } : {},
    home: "",
    cur: "EUR",
    zone: 0,
    drive: "own",
    tools: false,
    how: false,
    acc: "ot",
  };
}

export function firstQuestion(s: FlowState): number {
  return s.given ? 2 : 0;
}

/** The figure, and every row of the slip, exist only on the result screen. */
export function showsFigure(s: FlowState): boolean {
  return s.step === 0 && s.q === RESULT_Q;
}

export function answersToGo(s: FlowState): number {
  return RESULT_Q - Math.max(s.q, firstQuestion(s));
}

export function start(s: FlowState): FlowState {
  return { ...s, q: firstQuestion(s) };
}

export function answer(s: FlowState, payload: PayPayload, key: QuestionKey, value: string): FlowState {
  const next: FlowState = { ...s, touched: { ...s.touched, [key]: true }, q: s.q + 1 };
  if (key === "field") {
    next.field = value;
    const inField = payload.trades.filter((t) => t.field === value);
    if (!inField.some((t) => t.key === s.trade)) {
      next.trade = inField[0]?.key ?? s.trade;
      next.touched.trade = false;
    }
  } else if (key === "trade") next.trade = value;
  else if (key === "exp") next.exp = value as Experience;
  else if (key === "cert") next.cert = value as Cert;
  else if (key === "eng") next.eng = value as Level;
  else if (key === "nor") next.nor = value as Level;
  return next;
}

export function back(s: FlowState): FlowState {
  if (s.step === 1) return { ...s, step: 0, how: false };
  if (s.q > firstQuestion(s)) return { ...s, q: s.q - 1, how: false };
  if (s.q === firstQuestion(s)) return { ...s, q: -1 };
  return s;
}

/**
 * "Try another trade": back to the first question, the field, keeping nothing
 * of the typed current pay; the same when the person came in with a trade.
 */
export function again(s: FlowState): FlowState {
  return {
    ...s,
    step: 0,
    q: 0,
    given: false,
    how: false,
    home: "",
    cur: "EUR",
    zone: 0,
    drive: "own",
    tools: false,
    touched: { ...s.touched, field: false, trade: false },
  };
}

export function noLanguage(s: FlowState): boolean {
  return s.eng === "None" && s.nor === "None";
}

/* ------------------------------------------------------ the sheet's lines */

/** The keys of the building lines that belong under working hours and overtime; the rest go under what moves your pay. */
const BUILDING_HOURS = new Set(["fob_week_hours", "fob_overtime_base", "fob_overtime_50", "fob_overtime_100"]);

export type SheetLine = { text: string; tag: "LAW" | "AGREEMENT" | null; href?: string };

export function lineOf(l: PayLine, lang: PayLang): SheetLine {
  return { text: lang === "no" ? l.no : l.en, tag: l.basis };
}

export function buildingHourLines(payload: PayPayload): PayLine[] {
  return payload.lines.building.filter((l) => l.key !== undefined && BUILDING_HOURS.has(l.key));
}

export function buildingPayLines(payload: PayPayload): PayLine[] {
  return payload.lines.building.filter((l) => l.key === undefined || !BUILDING_HOURS.has(l.key));
}

/** The building tiers' steps: a certificate approved in Norway over one year, and one year over none. */
export function buildingSteps(trade: PayTrade): { cert: number; year: number } | null {
  if (!trade.building) return null;
  const r = (c: Cert, e: Experience) => resultFor(trade, c, e)?.hourly ?? null;
  const skilled = r("approved", "1to5");
  const oneYear = r("none", "1to5");
  const none = r("none", "lt1");
  if (skilled === null || oneYear === null || none === null) return null;
  return { cert: Math.round((skilled - oneYear) * 100) / 100, year: Math.round((oneYear - none) * 100) / 100 };
}

export type SectionKey = "ot" | "add" | "mv" | "work" | "src";

/** The sections of "How this is calculated" that a trade has, in the sheet's order. */
export function sheetSections(trade: PayTrade): SectionKey[] {
  const out: SectionKey[] = ["ot"];
  if (trade.building) out.push("add");
  out.push("mv");
  if (trade.role) out.push("work");
  out.push("src");
  return out;
}
