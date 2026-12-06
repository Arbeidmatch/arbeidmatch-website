/**
 * ORDER 693: one job of the public list as its three views draw it (List, Cards,
 * Compact), from the mockup he approved on 2 December 2026.
 *
 * HIS WORDS: "ce naiba iti place sa ingramadesti. fii super critic". So an item
 * carries few things: the trade, the employer's own title when it is another,
 * the place, the language, the positions, "Housing provided" only when the
 * advert says so, the pay only when the advert states it, the apply-by line and
 * the three counts. No Job ID ("nu este nevoie de id ul anuntului decat in
 * interiorul anuntului"), no Norwegian trade word, no benefits, no pills, no
 * course line, no "local employer", no "Pay agreed with the employer".
 *
 * Pure: the server's first screen and the browser's filtered list draw the same
 * item from the same index row.
 */
import { applyByValue, capitalised, fixedPhrase, MARKET_TEXTS, payText, shortDateText, tradeName, VIEW_TEXTS, type MarketLang } from "./i18n";
import type { OwnRow } from "./job-index";
import { marketJobPath } from "./pure";
import { marketLangHref } from "./i18n";
import type { JobPhoto, MarketSiteCard } from "./types";

export type ItemCounts = { views: number; hearts: number; shares: number };

export type JobItem = {
  key: string;
  /** The advert; null for one of our jobs without a public page (the item is then no link). */
  href: string | null;
  /** The trade, the item's title. */
  trade: string;
  /** The title's own language when it is not the page's (our adverts are written in English). */
  tradeLang?: string;
  /** The employer's own title, beside the trade, only when it says something else. */
  ownTitle: string | null;
  place: string | null;
  /** "Norwegian required" or "English works"; null leaves its column empty. */
  language: string | null;
  positions: string | null;
  /** The one highlighted fact, only when the advert says housing is provided. */
  housing: string | null;
  /** First among the facts, in gold, only when the advert states it. */
  pay: string | null;
  /** "Apply as soon as possible" / "Apply by 17 December 2026". */
  applyBy: string | null;
  /** Compact: "As soon as possible" / "By 17 Dec 2026". */
  applyShort: string | null;
  /** Null when the source does not send them: then no count is drawn, never a 0 nobody counted. */
  counts: ItemCounts | null;
  photo: JobPhoto | null;
  privateTest: boolean;
  /** One of our own jobs: its id, for a staff member's Change picture link. */
  ownId: string | null;
};

/** ORDER 693: the frozen test photo of the approved mockup, shown only on a private test list with ?testphoto=1. */
export const TEST_PHOTO: JobPhoto = { url: "/jobs/test-photo.jpg", focusX: 50, focusY: 30 };

function count(v: unknown): number | null {
  const n = Number(v);
  return typeof v === "number" && Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : null;
}

function countsOf(views: unknown, hearts: unknown, shares: unknown): ItemCounts | null {
  const v = count(views);
  const h = count(hearts);
  const s = count(shares);
  return v == null || h == null || s == null ? null : { views: v, hearts: h, shares: s };
}

function clampPct(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : fallback;
}

/** A photo the item may draw, with its focus point kept inside 0-100; anything else is no photo. */
export function photoOf(p: unknown): JobPhoto | null {
  if (!p || typeof p !== "object") return null;
  const o = p as Record<string, unknown>;
  const url = typeof o.url === "string" ? o.url.trim() : "";
  if (!url || !((url.startsWith("/") && !url.startsWith("//")) || url.startsWith("https://"))) return null;
  return { url, focusX: clampPct(o.focusX, 50), focusY: clampPct(o.focusY, 50) };
}

/** The crop's focus point as CSS. */
export function photoPosition(p: JobPhoto): string {
  return `${p.focusX}% ${p.focusY}%`;
}

function applyLines(card: Pick<MarketSiteCard, "applyBy" | "applyByDate" | "applyAsap">, lang: MarketLang): { long: string | null; short: string | null } {
  const t = VIEW_TEXTS[lang];
  if (card.applyAsap === true) return { long: t.applyAsap, short: t.asapShort };
  const v = applyByValue(card, lang);
  if (!v) return { long: null, short: null };
  if (v.rolling) return { long: t.applyAsap, short: t.asapShort };
  const short = shortDateText(card.applyByDate, lang);
  return { long: t.applyBy(v.text), short: short ? t.byShort(short) : t.byShort(v.text) };
}

export function marketItem(card: MarketSiteCard, lang: MarketLang, opts: { privateTest?: boolean; testPhoto?: boolean } = {}): JobItem {
  const t = MARKET_TEXTS[lang];
  const trade = capitalised(tradeName(card.trade, lang));
  const zone = card.zone ? fixedPhrase(card.zone.trim(), lang) : null;
  const place = [card.place, zone].map((v) => (v ?? "").trim()).filter(Boolean).join(", ") || null;
  const adv = card.advertTitle?.trim() || null;
  // The Norwegian word of the trade stays off the item (ORDER 693), also as part of a longer word ("Bilmekaniker", "Rørleggere").
  const no = card.trade.no.trim().toLowerCase();
  const same = (a: string) =>
    [trade, card.trade.en, card.trade.no].some((b) => b.trim().toLowerCase() === a.toLowerCase()) || (no.length >= 4 && a.toLowerCase().includes(no));
  const apply = applyLines(card, lang);
  const pay = card.pay?.trim() || null;
  const privateTest = Boolean(opts.privateTest || card.privateTest);
  return {
    key: card.id,
    href: marketLangHref(marketJobPath(card.id), lang),
    trade,
    ownTitle: adv && !same(adv) ? adv : null,
    place,
    language: card.englishWorks ? t.englishWorks : card.norwegianRequired === true ? t.norwegianRequired : null,
    positions: Number.isFinite(card.positions) && card.positions > 0 ? t.positions(card.positions) : null,
    housing: card.housingProvided === true ? VIEW_TEXTS[lang].housingProvided : null,
    pay: pay ? payText(pay, lang) : null,
    applyBy: apply.long,
    applyShort: apply.short,
    counts: countsOf(card.views, card.hearts, card.shares),
    // The test photo stands in only on a private test list; no public job gets one here.
    photo: photoOf(card.photo) ?? (opts.testPhoto && privateTest ? TEST_PHOTO : null),
    privateTest,
    ownId: null,
  };
}

/** One of our own jobs: its own photo, its own counts (ORDER 602), the facts it has. */
export function ownItem(job: OwnRow, lang: MarketLang): JobItem {
  const t = MARKET_TEXTS[lang];
  const trade = (job.title_en ?? "").trim() || job.title;
  const place = (job.location ?? "").trim() || (job.country ?? "").trim() || null;
  return {
    key: job.id,
    href: job.href,
    trade,
    tradeLang: lang === "en" ? undefined : "en",
    ownTitle: null,
    place,
    language: job.public_requires_norwegian === true ? t.norwegianRequired : null,
    positions: null,
    housing: job.accommodation_provided === true ? VIEW_TEXTS[lang].housingProvided : null,
    pay: job.rate?.trim() || null,
    applyBy: null,
    applyShort: null,
    counts: { views: count(job.public_views) ?? 0, hearts: count(job.public_likes) ?? 0, shares: count(job.public_shares) ?? 0 },
    // The drawn card carries the job's title and place in its own pixels: under the item's title it reads twice, cut. No photo then.
    photo: job.image_kind === "card" ? null : photoOf({ url: job.image, focusX: 50, focusY: 28 }),
    privateTest: false,
    ownId: job.id,
  };
}
