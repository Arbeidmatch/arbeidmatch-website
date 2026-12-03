import { MARKET_TEXTS, applyByValue, capitalised, fixedPhrase, floorLawText, floorSourceText, floorTrade, marketLangHref, payText, tradeName, type MarketLang } from "./i18n";
import type { AdvertWords, MapPoint, MarketEventKind, MarketSiteCard, MarketSiteDetail, PassReason, ReportReason } from "./types";

/**
 * The parts of the market jobs (ORDER 514) that decide something without
 * touching the network or a cookie, so they can be tested on their own.
 */

/** The preview cookie RecOS hands a signed-in staff member, forwarded to the ATS as x-market-preview. */
export const PREVIEW_COOKIE = "am_market_preview";
export const PREVIEW_HEADER = "x-market-preview";
export const PREVIEW_MAX_AGE_SECONDS = 12 * 60 * 60;

/** The anonymous visitor id the events are counted by. Random, first party, never tied to a person. */
export const VISITOR_COOKIE = "am_vid";
export const VISITOR_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

const MARKET_ID = /^M-\d{1,12}$/;

export function isMarketId(value: unknown): value is string {
  return typeof value === "string" && MARKET_ID.test(value);
}

/** Where a market job opens on this site. */
export function marketJobPath(id: string): string {
  return `/jobs/m/${encodeURIComponent(id)}`;
}

/**
 * ORDER 654: may search engines list this job's page? Only an open job seen by
 * an ordinary visitor: no staff preview cookie, no staff answer and no
 * private-test view. A closed job and every preview stay out.
 */
export function marketPageIndexable(job: { state: "open" | "closed"; privateTest: boolean }, staff: boolean, previewToken: string | null): boolean {
  return job.state === "open" && !job.privateTest && !staff && previewToken === null;
}

/** ORDER 654: the addresses the sitemap lists, from the public list: open jobs only, never a private-test view. */
export function marketSitemapPaths(list: { jobs: Array<{ id: string; state: "open" | "closed"; privateTest: boolean }>; privateTest: boolean; staff: boolean }): string[] {
  if (list.privateTest || list.staff) return [];
  return list.jobs.filter((j) => j.state === "open" && !j.privateTest && isMarketId(j.id)).map((j) => marketJobPath(j.id));
}

/**
 * Sign in from a market job's window (ORDER 514, rule 14b): the session opens
 * in RecOS, and its jobs page then opens this job's Recommend me window, where
 * the candidate confirms "Recommend me for this job" and sends.
 */
export function marketSignInPath(id: string): string {
  const next = `/candidate/jobs?filter=opportunities&job=${encodeURIComponent(id)}`;
  return `/candidate-login?${new URLSearchParams({ next }).toString()}`;
}

/**
 * Rule 16: where a signed-in member of staff changes one of our job's pictures,
 * the job's own picture editor in RecOS with its current picture selected.
 * RecOS checks the edit right there; this only says where to go.
 */
export function staffPictureUrl(atsBase: string, jobId: string): string {
  return `${atsBase.replace(/\/+$/, "")}/jobs/${encodeURIComponent(jobId)}?edit=image`;
}

/**
 * Where the preview route may send the browser on: the list or one market
 * job, nothing else. Anything else (another path, another host, a protocol
 * relative address) falls back to the list, so the route can never be used to
 * bounce a visitor somewhere we did not choose.
 */
export function safePreviewNext(next: unknown): string {
  if (typeof next !== "string") return "/jobs";
  if (next === "/jobs") return next;
  const match = /^\/jobs\/m\/(M-\d{1,12})$/.exec(next);
  return match ? `/jobs/m/${match[1]}` : "/jobs";
}

/** A preview token is passed through to the ATS untouched; only its shape is checked here. */
export function cleanPreviewToken(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const token = value.trim();
  return /^[A-Za-z0-9._~+/=-]{8,512}$/.test(token) ? token : null;
}

export const PASS_REASONS: Array<{ key: PassReason; label: string }> = [
  { key: "pay", label: "Pay too low" },
  { key: "place", label: "Too far away" },
  { key: "trade", label: "Not my trade" },
  { key: "language", label: "Language" },
  { key: "housing", label: "No housing" },
  { key: "other", label: "Other" },
];

export const REPORT_REASONS: Array<{ key: ReportReason; label: string }> = [
  { key: "fee", label: "Asks for money" },
  { key: "fraud", label: "Looks like fraud" },
  { key: "unavailable", label: "No longer available" },
  { key: "wrong_info", label: "Wrong information" },
  { key: "below_minimum", label: "Pay below the legal minimum" },
  { key: "discrimination", label: "Discrimination" },
  { key: "other", label: "Something else" },
];

const EVENT_KINDS: readonly MarketEventKind[] = ["view", "keep", "interested", "pass", "send", "recommend", "check_source", "report"];
const PASS_KEYS = new Set<string>(PASS_REASONS.map((r) => r.key));
const REPORT_KEYS = new Set<string>(REPORT_REASONS.map((r) => r.key));
export const NOTE_MAX = 500;

export type MarketEventInput = { kind: MarketEventKind; reason?: string; note?: string };

/**
 * What the browser may ask this site to count. The visitor id, the user agent
 * and the preview token are added on the server; the browser only names the
 * event, and a reason and note where the event takes one. Pass and report need
 * a reason, and "other" needs a note.
 */
export function validateEventBody(body: unknown): { ok: true; value: MarketEventInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "invalid_body" };
  const raw = body as Record<string, unknown>;
  const kind = raw.kind;
  if (typeof kind !== "string" || !(EVENT_KINDS as readonly string[]).includes(kind)) return { ok: false, error: "invalid_kind" };
  const note = typeof raw.note === "string" ? raw.note.trim().slice(0, NOTE_MAX) : "";
  if (kind === "pass" || kind === "report") {
    const reason = typeof raw.reason === "string" ? raw.reason : "";
    const allowed = kind === "pass" ? PASS_KEYS : REPORT_KEYS;
    if (!allowed.has(reason)) return { ok: false, error: "invalid_reason" };
    if (reason === "other" && !note) return { ok: false, error: "note_required" };
    return { ok: true, value: { kind, reason, ...(note ? { note } : {}) } };
  }
  return { ok: true, value: { kind: kind as MarketEventKind } };
}

/** What a market card shows, worked out once so the card itself only draws it. */
export type MarketCardView = {
  id: string;
  href: string;
  tradeEn: string;
  tradeNo: string;
  title: string;
  /** ORDER 660: the advert's own title, when it says more than the trade word. */
  advertTitle: string | null;
  placeLine: string;
  idLine: string;
  /** The deadline as the Apply by row's value, in the page's language. */
  applyBy: string | null;
  /** ORDER 688: the card's apply-by line as a sentence ("apply by 5 January 2027"). */
  applyByLine: string | null;
  /** The advert's pay, or "Pay agreed with the employer": never the legal minimum (ORDER 660). */
  pay: string | null;
  /** The advert itself states the pay. */
  payStated: boolean;
  /** ORDER 688: at most two whole benefits, in the language of `perksLang`. */
  perks: string[];
  perksLang: MarketLang;
  /** "and 3 more" when the advert names more benefits than the card shows. */
  morePerks: string | null;
  /** Always in the same order: language, experience vs certificate, positions, new today. */
  badges: Array<{ label: string; tone: "green" | "gold" | "navy" }>;
  /** ORDER 688: the line under "Norwegian required". */
  courseHint: string | null;
  privateTest: boolean;
};

/** ORDER 688: how many benefits a card names before "and N more". */
export const CARD_PERKS = 2;

function cleanList(list: string[] | null | undefined): string[] | null {
  if (!Array.isArray(list)) return null;
  const out = list.filter((p) => typeof p === "string" && p.trim()).map((p) => p.trim());
  return out.length ? out : null;
}

/**
 * ORDER 688: a card's benefits in the page's language. A job that asks for
 * Norwegian keeps the employer's Norwegian; Romanian falls back to English, as
 * the advert does; anything missing shows the advert's own list.
 */
export function cardPerks(card: Pick<MarketSiteCard, "perks" | "perksEn" | "perksRo" | "norwegianRequired">, lang: MarketLang): { list: string[]; lang: MarketLang } {
  const base = cleanList(card.perks) ?? [];
  if (card.norwegianRequired === true || lang === "no") return { list: base, lang: "no" };
  const en = cleanList(card.perksEn);
  const ro = lang === "ro" ? cleanList(card.perksRo) : null;
  if (ro) return { list: ro, lang: "ro" };
  if (en) return { list: en, lang: "en" };
  return { list: base, lang: "no" };
}

/**
 * One market card. The place line never names the firm or the board the
 * advert came from: "local employer" is the only employer it states. Every
 * word the card adds is in the page's language (rule 7); the advert's own
 * words are left as they came.
 */
export function marketCardView(card: MarketSiteCard, listPrivateTest = false, lang: MarketLang = "en"): MarketCardView {
  const t = MARKET_TEXTS[lang];
  const zone = card.zone ? fixedPhrase(card.zone.trim(), lang) : null;
  const where = [card.place, zone].map((v) => (v ?? "").trim()).filter(Boolean);
  const badges: MarketCardView["badges"] = [];
  if (card.englishWorks) badges.push({ label: t.englishWorks, tone: "green" });
  // ORDER 617: the advert's own Norwegian requirement, in the same place and size; never guessed.
  else if (card.norwegianRequired === true) badges.push({ label: t.norwegianRequired, tone: "navy" });
  if (card.experienceInsteadOfCertificate) badges.push({ label: t.experienceVsCertificate, tone: "green" });
  // ORDER 688: always language, experience, positions, then new today, so the badges of a row line up.
  if (Number.isFinite(card.positions) && card.positions > 0) {
    badges.push({ label: t.positions(card.positions), tone: "navy" });
  }
  if (card.newToday) badges.push({ label: t.newToday, tone: "gold" });
  const perks = cardPerks(card, lang);
  const shownPerks = perks.list.slice(0, CARD_PERKS);
  const total = typeof card.perksTotal === "number" && Number.isFinite(card.perksTotal) ? Math.max(card.perksTotal, perks.list.length) : perks.list.length;
  const deadline = applyByValue(card, lang);
  const trade = tradeName(card.trade, lang);
  // ORDER 660: the legal minimum is never the pay a card shows; without pay in the advert it is agreed with the employer.
  const pay = card.pay?.trim() || null;
  const ownTitle = card.advertTitle?.trim() || null;
  return {
    id: card.id,
    href: marketLangHref(marketJobPath(card.id), lang),
    tradeEn: trade,
    // The Norwegian name under the trade, unless the page is already in Norwegian.
    tradeNo: lang === "no" ? "" : card.trade.no,
    // RecOS titles a market job by its trade in English; another language names the trade in its own words.
    title: card.title.trim().toLowerCase() === card.trade.en.trim().toLowerCase() ? capitalised(trade) : card.title,
    placeLine: [...where, t.localEmployer].join(", "),
    idLine: t.jobId(card.id),
    applyBy: deadline?.text ?? null,
    applyByLine: deadline ? (deadline.rolling ? t.applyRollingLine : t.applyByLine(deadline.text)) : null,
    advertTitle: ownTitle && ownTitle.toLowerCase() !== card.trade.no.trim().toLowerCase() && ownTitle.toLowerCase() !== card.trade.en.trim().toLowerCase() ? ownTitle : null,
    pay: pay ? payText(pay, lang) : t.payAgreedCard,
    payStated: Boolean(pay),
    perks: shownPerks,
    perksLang: perks.lang,
    morePerks: total > shownPerks.length ? t.morePerks(total - shownPerks.length) : null,
    badges,
    courseHint: !card.englishWorks && card.norwegianRequired === true ? t.courseHint : null,
    privateTest: listPrivateTest || card.privateTest,
  };
}

function time(value: string | null | undefined): number {
  const t = value ? Date.parse(value) : NaN;
  return Number.isFinite(t) ? t : 0;
}

export type ListEntry<T> = { kind: "own"; job: T } | { kind: "market"; card: MarketSiteCard };

/**
 * Our jobs and the market jobs in one list, newest first.
 *
 * Our own jobs keep the order the board gives them; the market jobs, newest
 * first, are woven in by date. With no market jobs the list is exactly ours,
 * untouched, which is what every visitor sees while the switch is off.
 */
export function mergeNewestFirst<T>(own: T[], market: MarketSiteCard[], ownDate: (job: T) => string | null): ListEntry<T>[] {
  const out: ListEntry<T>[] = [];
  const sorted = [...market].sort((a, b) => time(b.postedAt) - time(a.postedAt));
  let i = 0;
  let j = 0;
  while (i < own.length || j < sorted.length) {
    if (j >= sorted.length) out.push({ kind: "own", job: own[i++] });
    else if (i >= own.length) out.push({ kind: "market", card: sorted[j++] });
    else if (time(sorted[j].postedAt) > time(ownDate(own[i]))) out.push({ kind: "market", card: sorted[j++] });
    else out.push({ kind: "own", job: own[i++] });
  }
  return out;
}

function fold(value: string): string {
  return value.toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae").replace(/å/g, "a").normalize("NFD").replace(/\p{Diacritic}/gu, "").trim();
}

/** The list's search and location filters, applied to market jobs by title, trade and place. */
export function filterMarketSearch(cards: MarketSiteCard[], search: string, location: string): MarketSiteCard[] {
  const words = fold(search).split(/\s+/).filter(Boolean);
  const town = fold(location);
  return cards.filter((card) => {
    const text = fold(`${card.title} ${card.trade.en} ${card.trade.no}`);
    const where = [card.place, card.zone].map((v) => fold(v ?? ""));
    return words.every((w) => text.includes(w)) && (!town || where.includes(town));
  });
}

/**
 * The "English works" filter on /jobs (ORDER 596): only the market jobs whose
 * advert says English is enough. Our own adverts carry no such fact, so the
 * filtered list holds none of them rather than a guess.
 */
export function englishWorksOnly(cards: MarketSiteCard[]): MarketSiteCard[] {
  return cards.filter((card) => card.englishWorks === true);
}

/** ?english=1 turns the filter on; anything else leaves the list whole. */
export function parseEnglishFilter(value: string | string[] | undefined): boolean {
  return (Array.isArray(value) ? value[0] : value) === "1";
}

/** Check my pay: the week the visitor picks. A rotation averages full time over its period. */
export type PayWeek = 37.5 | 40 | 45 | "rotation";
export const PAY_WEEKS: Array<{ key: PayWeek; label: string }> = [
  { key: 37.5, label: "37.5 h a week" },
  { key: 40, label: "40 h a week" },
  { key: 45, label: "45 h a week" },
  { key: "rotation", label: "2 weeks on, 2 off" },
];

/** Working Environment Act: ordinary hours end at 40 a week, overtime above them is paid at least 40 % extra. */
const ORDINARY_WEEK = 40;
const OVERTIME_EXTRA = 0.4;

/**
 * Check my pay (ORDER 514, board 3): the month before tax at the legal minimum
 * for the week picked, rounded to 100 NOK. Only the rate the owner keeps in
 * Settings and the law's overtime rule go into it; nothing is estimated.
 */
export function payMonth(rate: number, week: PayWeek): { hours: number; overtime: number; month: number } {
  const hours = week === "rotation" ? 37.5 : week;
  const overtime = Math.max(0, hours - ORDINARY_WEEK);
  const weekPay = (hours - overtime) * rate + overtime * rate * (1 + OVERTIME_EXTRA);
  return { hours, overtime, month: Math.round((weekPay * 52) / 12 / 100) * 100 };
}

/** 48050 as "48 050", the way the boards write money. */
export function spacedNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

const FIT_ID = /^(r[1-9]|lang)$/;

/** The answers of Check if I fit: only known question ids, only true or false; anything else is dropped. */
export function cleanFitAnswers(body: unknown): Record<string, boolean> {
  const raw = body && typeof body === "object" ? (body as { answers?: unknown }).answers : null;
  const out: Record<string, boolean> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (FIT_ID.test(k) && typeof v === "boolean") out[k] = v;
  }
  return out;
}

/**
 * Where the job is (board 3): a picture of Kartverket's public topographic map
 * around the municipality, drawn by their free map service as a plain image,
 * so the page loads no map script and sends nothing but the picture request.
 * The box is widened by the latitude so the map is not stretched; the job sits
 * in the middle, where the page draws its pin.
 */
export const MAP_WIDTH = 800;
export const MAP_HEIGHT = 300;

export function mapImageUrl(p: MapPoint, width = MAP_WIDTH, height = MAP_HEIGHT, latSpan = 0.08): string {
  const lonSpan = (latSpan * (width / height)) / Math.cos((p.lat * Math.PI) / 180);
  const r = (n: number) => n.toFixed(5);
  // WMS 1.3.0 in EPSG:4326 takes the box as latitude first.
  const bbox = [p.lat - latSpan / 2, p.lon - lonSpan / 2, p.lat + latSpan / 2, p.lon + lonSpan / 2].map(r).join(",");
  const q = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.3.0",
    REQUEST: "GetMap",
    LAYERS: "topo",
    STYLES: "",
    CRS: "EPSG:4326",
    BBOX: bbox,
    WIDTH: String(width),
    HEIGHT: String(height),
    FORMAT: "image/png",
  });
  return `https://wms.geonorge.no/skwms1/wms.topo?${q.toString()}`;
}

/** Open the map: the same point on OpenStreetMap, where it can be moved and zoomed. */
export function openMapUrl(p: MapPoint): string {
  const lat = p.lat.toFixed(5);
  const lon = p.lon.toFixed(5);
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=12/${lat}/${lon}`;
}

/**
 * The advert's own words in the page's language (ORDER 659, his words of 1
 * December 2026: the language is handled from the top, not from two places).
 *
 * ORDER 688: English by default, every language reads whole, and nothing ever
 * says a translation is on its way.
 *  - a job that asks for Norwegian: the employer's Norwegian on every page;
 *  - English page: the stored English, else the base fields;
 *  - Romanian page: the stored Romanian, else the English, else the base fields;
 *  - Norwegian page: the base fields (the Norwegian, or the English of an
 *    advert the employer wrote in English).
 * `note` says which line stands above the words: the ORDER 600 translation
 * note only when the words shown were translated from the language the
 * employer wrote in; "own words" only above the employer's own Norwegian;
 * nothing above an advert shown in the language the employer wrote it in.
 */
export type AdvertShown = "original" | "translation";
export type AdvertNote = "translation" | "translationOther" | "ownWords" | null;

function advertHasProse(w: AdvertWords): boolean {
  const p = w.prose;
  return Boolean(p && (p.about.length || p.tasks.length || p.requirements.length || p.gives.length));
}

/** Nothing to show: no list item and no paragraph. */
export function isEmptyAdvert(w: AdvertWords): boolean {
  return !w.requirements.length && !w.tasks.length && !w.gives.length && !advertHasProse(w);
}

type AdvertSource = Pick<MarketSiteDetail, "requirements" | "tasks" | "gives" | "prose"> & {
  english?: AdvertWords | null;
  romanian?: AdvertWords | null;
  norwegianRequired?: boolean;
  advertLanguage?: "no" | "en" | "other";
};

export type AdvertChoice = { words: AdvertWords; shown: AdvertShown; wordsLang: MarketLang; note: AdvertNote };

export function advertFor(job: AdvertSource, lang: MarketLang): AdvertChoice {
  const base: AdvertWords = { requirements: job.requirements, tasks: job.tasks, gives: job.gives, ...(job.prose ? { prose: job.prose } : {}) };
  const written: MarketLang = job.advertLanguage === "en" || job.advertLanguage === "other" ? "en" : "no";
  const original: AdvertChoice = { words: base, shown: "original", wordsLang: written, note: written === "no" ? "ownWords" : null };
  if (job.norwegianRequired === true || lang === "no") return original;
  // ORDER 660: a translation made before the advert's running text was read is not the whole advert.
  const wantsProse = advertHasProse(base);
  const usable = (w: AdvertWords | null | undefined): w is AdvertWords => Boolean(w && !isEmptyAdvert(w) && (!wantsProse || w.prose));
  const pick = (words: AdvertWords, wordsLang: MarketLang): AdvertChoice =>
    wordsLang === written
      ? { words, shown: "original", wordsLang, note: null }
      : { words, shown: "translation", wordsLang, note: written === "no" ? "translation" : "translationOther" };
  if (lang === "ro" && usable(job.romanian)) return pick(job.romanian, "ro");
  if (usable(job.english)) return pick(job.english, "en");
  return original;
}

/** One row of the About the job table (ORDER 688: rows that say the same sentence are one row). */
export type AboutRow = { label: string; value: string; notes: string[] };

/** The comma-separated parts of a kind or extent line. */
function parts(text: string): string[] {
  return text
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

/** A text compared without case, punctuation or extra spaces. */
function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * ORDER 688: the kind of employment and the extent never say the same words.
 * Whatever of the kind line the hours already say is left out of it; a kind
 * line with nothing left is no row at all.
 */
export function employmentAndHours(employment: string | null | undefined, hours: string): { employment: string | null; hours: string } {
  const kind = employment?.trim() || "";
  if (!kind) return { employment: null, hours };
  const said = new Set(parts(hours).map(norm));
  const left = parts(kind).filter((p) => !said.has(norm(p)));
  if (!left.length) return { employment: null, hours };
  const joined = left.join(", ");
  return { employment: /^[A-Z]/.test(kind) ? capitalised(joined) : joined, hours };
}

type AboutSource = Pick<MarketSiteDetail, "housing" | "travelToWork" | "travelToNorway" | "start" | "employment" | "hours" | "applyBy" | "applyByDate">;

/**
 * ORDER 688: the About the job table in the page's language. Rows whose value
 * is the same sentence are one row whose label names them all; the small notes
 * (usual housing, usual travel cost) stay once each beside it.
 */
export function aboutRows(job: AboutSource, lang: MarketLang): AboutRow[] {
  const t = MARKET_TEXTS[lang];
  const { employment, hours } = employmentAndHours(job.employment, job.hours);
  const deadline = applyByValue(job, lang);
  const raw: Array<{ label: string; value: string; note: string | null }> = [
    { label: t.housing, value: fixedPhrase(job.housing.text, lang), note: job.housing.usual ? fixedPhrase(job.housing.usual, lang) : null },
    { label: t.travelToWork, value: fixedPhrase(job.travelToWork, lang), note: null },
    { label: t.travelToNorway, value: fixedPhrase(job.travelToNorway.text, lang), note: job.travelToNorway.usual ? fixedPhrase(job.travelToNorway.usual, lang) : null },
    { label: t.start, value: fixedPhrase(job.start, lang), note: null },
    ...(employment ? [{ label: t.employment, value: fixedPhrase(employment, lang), note: null }] : []),
    { label: t.hours, value: fixedPhrase(hours, lang), note: null },
    ...(deadline ? [{ label: t.applyBy, value: deadline.text, note: null }] : []),
  ];
  const rows: Array<{ labels: string[]; value: string; notes: string[] }> = [];
  for (const r of raw) {
    if (!r.value.trim()) continue;
    const same = rows.find((x) => norm(x.value) === norm(r.value));
    if (same) {
      same.labels.push(r.label);
      if (r.note && !same.notes.includes(r.note)) same.notes.push(r.note);
    } else {
      rows.push({ labels: [r.label], value: r.value, notes: r.note ? [r.note] : [] });
    }
  }
  return rows.map((r) => ({
    label: r.labels.map((l, i) => (i === 0 ? l : l.charAt(0).toLowerCase() + l.slice(1))).join(", "),
    value: r.value,
    notes: r.notes,
  }));
}

/**
 * ORDER 694: the Key facts card under the band, one fact a row, in this order:
 * Housing, Start, Employment, Hours, Language, Positions, Apply by, Travel (Pay
 * is the card's first row and drawn on its own). Rows whose value is the same
 * sentence are still one row (ORDER 688); a merged row stands where its first
 * fact would. Both travel facts saying the same read as one Travel row.
 */
export function keyFactRows(
  job: AboutSource & Pick<MarketSiteCard, "englishWorks" | "norwegianRequired" | "positions">,
  lang: MarketLang,
): AboutRow[] {
  const t = MARKET_TEXTS[lang];
  const { employment, hours } = employmentAndHours(job.employment, job.hours);
  const deadline = applyByValue(job, lang);
  const language = job.englishWorks ? t.englishWorks : job.norwegianRequired === true ? t.norwegianRequired : null;
  const positions = Number.isFinite(job.positions) && job.positions > 0 ? String(job.positions) : null;
  const raw: Array<{ label: string; value: string; note: string | null; merge: boolean }> = [
    { label: t.housing, value: fixedPhrase(job.housing.text, lang), note: job.housing.usual ? fixedPhrase(job.housing.usual, lang) : null, merge: true },
    { label: t.start, value: fixedPhrase(job.start, lang), note: null, merge: true },
    ...(employment ? [{ label: t.employment, value: fixedPhrase(employment, lang), note: null, merge: true }] : []),
    { label: t.hours, value: fixedPhrase(hours, lang), note: null, merge: true },
    ...(language ? [{ label: t.language, value: language, note: null, merge: false }] : []),
    ...(positions ? [{ label: t.positionsLabel, value: positions, note: null, merge: false }] : []),
    ...(deadline ? [{ label: t.applyBy, value: deadline.rolling ? t.asap : deadline.text, note: deadline.rolling ? t.reviewedAsTheyCome : null, merge: false }] : []),
    { label: t.travelToWork, value: fixedPhrase(job.travelToWork, lang), note: null, merge: true },
    { label: t.travelToNorway, value: fixedPhrase(job.travelToNorway.text, lang), note: job.travelToNorway.usual ? fixedPhrase(job.travelToNorway.usual, lang) : null, merge: true },
  ];
  const rows: Array<{ labels: string[]; value: string; notes: string[] }> = [];
  for (const r of raw) {
    if (!r.value.trim()) continue;
    const same = r.merge ? rows.find((x) => norm(x.value) === norm(r.value)) : undefined;
    if (same) {
      same.labels.push(r.label);
      if (r.note && !same.notes.includes(r.note)) same.notes.push(r.note);
    } else {
      rows.push({ labels: [r.label], value: r.value, notes: r.note ? [r.note] : [] });
    }
  }
  return rows.map((r) => {
    if (r.labels.length === 2 && r.labels[0] === t.travelToWork && r.labels[1] === t.travelToNorway) {
      return { label: t.travel, value: t.travelBoth(r.value), notes: r.notes };
    }
    return {
      label: r.labels.map((l, i) => (i === 0 ? l : l.charAt(0).toLowerCase() + l.slice(1))).join(", "),
      value: r.value,
      notes: r.notes,
    };
  });
}

/** ORDER 694: one answer behind a question under the pay: the figure large, one sentence, the source. */
export type PayAnswer = { figure: string; sentence: string; source: { text: string; url: string } };

/**
 * ORDER 694: "What is the legal minimum?" Only when RecOS confirmed the trade's
 * sector and rate (the ORDER 660 rule: no pay in the advert); else no question.
 */
export function minimumAnswer(job: Pick<MarketSiteDetail, "pay" | "payFloor">, lang: MarketLang): PayAnswer | null {
  if (job.pay) return null;
  const floor = job.payFloor;
  const sector = floor?.sector?.trim();
  const rate = floor?.rate;
  if (!floor || !sector || typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0 || !floorLawText(floor, lang)) return null;
  const figure = Number.isInteger(rate) ? String(rate) : rate.toFixed(2);
  return {
    figure: MARKET_TEXTS[lang].perHour(figure),
    sentence: MARKET_TEXTS[lang].minimumSentence(floorTrade(sector, lang)),
    source: { text: floorSourceText(floor.source.text, lang), url: floor.source.url },
  };
}

/**
 * ORDER 694: "What is typical?" The monthly median of the trade, with the middle
 * half, only when RecOS sends the figures of an approved source row; never an
 * estimate. Romanian names the trade in the singular ("meseria de ...").
 */
export function typicalAnswer(job: Pick<MarketSiteDetail, "typical" | "trade">, lang: MarketLang): PayAnswer | null {
  const ty = job.typical;
  if (!ty) return null;
  const ok = [ty.median, ty.lower, ty.upper, ty.year].every((n) => typeof n === "number" && Number.isFinite(n) && n > 0);
  if (!ok || !(ty.lower <= ty.median && ty.median <= ty.upper) || !ty.source?.url) return null;
  const t = MARKET_TEXTS[lang];
  const who = lang === "ro" ? tradeName(job.trade, "ro") : lang === "no" ? ty.plural?.no : ty.plural?.en;
  if (!who?.trim()) return null;
  return {
    figure: t.perMonthNok(spacedNumber(ty.median)),
    sentence: t.typicalSentence(who, spacedNumber(ty.lower), spacedNumber(ty.upper)),
    source: { text: t.typicalSource(ty.year), url: ty.source.url },
  };
}

/** ORDER 694: a photo's focus point as a CSS position, kept inside 0 to 100. */
export function photoPosition(photo: { focusX: number; focusY: number }): string {
  const c = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50);
  return `${c(photo.focusX)}% ${c(photo.focusY)}%`;
}

/** ORDER 694: a usable photo: an https address on a job that carries one. */
export function usablePhoto(photo: MarketSiteCard["photo"]): { url: string; focusX: number; focusY: number } | null {
  return photo && typeof photo.url === "string" && /^https:\/\//.test(photo.url) ? photo : null;
}

/** ORDER 688, step 18: one fact as a page prints it, and where. */
export type PageFact = { where: string; text: string };

/**
 * ORDER 688, step 18: the facts printed more than once. Texts are compared
 * without case, punctuation or extra spaces; each repeated fact is named once,
 * as it was first printed.
 */
export function repeatedFacts(facts: PageFact[]): string[] {
  const seen = new Map<string, { text: string; count: number }>();
  for (const f of facts) {
    const key = norm(f.text);
    if (!key) continue;
    const entry = seen.get(key);
    if (entry) entry.count += 1;
    else seen.set(key, { text: f.text, count: 1 });
  }
  return [...seen.values()].filter((e) => e.count > 1).map((e) => e.text);
}

/** ORDER 688: the eyebrow over a page's title, the trade, left out when the title already says it. */
export function pageEyebrow(job: MarketSiteCard, lang: MarketLang): string | null {
  const trade = tradeName(job.trade, lang);
  return norm(trade) === norm(marketCardView(job, false, lang).title) ? null : trade;
}

/**
 * ORDER 688, step 18: the facts an open market job page prints, from the same
 * helpers the page draws with: the header lines and the Recruitment badge, the
 * pay and its answers, the Key facts rows (ORDER 694; the kind and extent of the
 * work part by part, so a repeated "full time" shows) and the advert's list items.
 */
export function pageFacts(job: MarketSiteDetail, lang: MarketLang): PageFact[] {
  const t = MARKET_TEXTS[lang];
  const v = marketCardView(job, false, lang);
  const out: PageFact[] = [];
  const eyebrow = pageEyebrow(job, lang);
  if (eyebrow) out.push({ where: "header", text: eyebrow });
  out.push({ where: "header", text: v.title });
  if (v.advertTitle) out.push({ where: "header", text: v.advertTitle });
  out.push({ where: "header", text: v.placeLine });
  // ORDER 694: language and positions left the band for Key facts; only Recruitment stays there.
  if (job.recruitmentOnly) out.push({ where: "badge", text: t.recruitment });
  out.push({ where: "pay", text: v.payStated ? (v.pay ?? "") : t.payAgreed });
  for (const a of [minimumAnswer(job, lang), typicalAnswer(job, lang)]) if (a) out.push({ where: "pay", text: a.sentence });
  const { employment, hours } = employmentAndHours(job.employment, job.hours);
  const kindOrExtent = new Set([employment ? fixedPhrase(employment, lang) : null, fixedPhrase(hours, lang)].filter(Boolean));
  for (const row of keyFactRows(job, lang)) {
    if (kindOrExtent.has(row.value)) for (const p of parts(row.value)) out.push({ where: `facts: ${row.label}`, text: p });
    else out.push({ where: `facts: ${row.label}`, text: row.value });
    for (const n of row.notes) out.push({ where: `facts: ${row.label}`, text: n });
  }
  const { words } = advertFor(job, lang);
  for (const g of words.gives) out.push({ where: "advert: offers", text: g });
  for (const r of words.requirements) out.push({ where: "advert: asks", text: r });
  for (const x of words.tasks) out.push({ where: "advert: work", text: x });
  return out;
}
