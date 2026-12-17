/**
 * GLIMT: THE PUBLIC ADVERTS BESIDE OUR OWN JOBS (ORDER 860, board PhonePublic of
 * the approved boards of 8 December 2026, docs/mockups/glimt-desktop-2026-12-08
 * in the RecOS repository).
 *
 * HIS REPORT, 8 December 2026: "cand dau pe go public nu mi apar joburile
 * publice", "imi apar doar ale mele". The list on /jobs showed the market
 * adverts after Go public; Glimt was built from our own jobs only. These items
 * are made from the very cards the list draws (GET /api/public/market-jobs, read
 * once on the same server render), with the market job page's own wording for
 * the pay and the employer, and nothing the advert does not state.
 *
 * Pure: nothing here is sent anywhere.
 */

import { MARKET_TEXTS, capitalised } from "@/lib/market-jobs/i18n";
import { marketCardView, marketJobPath } from "@/lib/market-jobs/pure";
import type { MarketSiteCard } from "@/lib/market-jobs/types";
import type { GlimtJobFacts, GlimtTrade } from "./rules";
import { glimtRoleOf, type GlimtJob, type GlimtTone } from "./feed";

/** ORDER 962: Glimt's own words for an advert that names no pay. The market pages keep payAgreed. */
export const GLIMT_PAY_AGREED = "Pay: Upon agreement";

/** The category each market trade is listed under in Glimt, in the words our own jobs use (feed-server INDUSTRY_WORDS). */
const TONE_OF_TRADE: Record<string, GlimtTone> = {
  electrician: "electrical",
  mechanic: "car",
  welder: "industry",
  machine_operator: "industry",
  warehouse: "industry",
  production: "industry",
  driver: "transport",
  cleaner: "cleaning",
};

const TONE_WORDS: Record<GlimtTone, string> = {
  building: "BUILDING AND CIVIL WORKS",
  electrical: "ELECTRICAL",
  industry: "INDUSTRY",
  car: "CAR WORKSHOPS",
  transport: "TRANSPORT",
  cleaning: "CLEANING",
};

export function toneOfTrade(key: string): GlimtTone {
  return TONE_OF_TRADE[key] ?? "building";
}

/** A count from RecOS as a whole number; absent from an older RecOS, then 0. */
function count(n: number | null | undefined): number {
  return typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0;
}

/**
 * What the five-question check may read from the advert: its trade and the
 * language it asks for. Without one of the two the advert gets no verdict at
 * all (null), so the check never says "might fit" about it (DO 6). The trade's
 * family is the one RecOS gives the same trade name in the check's own list.
 */
export function publicFitFacts(card: MarketSiteCard, trades: readonly GlimtTrade[]): GlimtJobFacts | null {
  const label = card.trade?.en?.trim();
  const language = card.norwegianRequired === true ? "norwegian" : card.englishWorks === true ? "english" : null;
  if (!label || !language) return null;
  const known = trades.find((t) => t.label.trim().toLowerCase() === label.toLowerCase());
  return {
    trade_key: card.trade.key || null,
    trade_label: capitalised(label),
    trade_family: known?.family ?? null,
    years_required: null,
    language,
    needs_d_number: false,
    needs_norway: false,
  };
}

/** One listed market advert as a Glimt item: the list card's own facts, in English (30 November and 8 December 2026). */
export function glimtPublicOf(card: MarketSiteCard, trades: readonly GlimtTrade[]): GlimtJob {
  const t = MARKET_TEXTS.en;
  const v = marketCardView(card, false, "en");
  const place = (card.place ?? "").trim();
  const tone = toneOfTrade(card.trade?.key ?? "");
  // The advert's own hourly figure, only when it states one sum per hour (for the line in the visitor's money).
  const hourly = card.payUnit === "hour" && typeof card.payMin === "number" && (card.payMax == null || card.payMax === card.payMin) ? card.payMin : null;
  const trade = v.title;
  const statedPay = v.payStated && v.pay ? v.pay : null;
  const payStated = statedPay !== null;
  return {
    id: card.id,
    slug: "",
    href: marketJobPath(card.id),
    // "Carpenter - Bergen" on the board; the dash is built from its code point, never written in a source file.
    title: place ? `${trade} ${String.fromCodePoint(0x2013)} ${place}` : trade,
    ...glimtRoleOf({ label: trade, key: card.trade?.key }, trade),
    industry: TONE_WORDS[tone],
    // The market job page's pay: as the advert states it, else its own line for an advert without pay.
    pay: statedPay ?? GLIMT_PAY_AGREED,
    hourly,
    city: place,
    country: "NO",
    // The market job page names the employer this way; the public card carries no name (rule: third person).
    employer: capitalised(t.localEmployer),
    facts: [],
    photo: "",
    views: count(card.views),
    likes: count(card.hearts),
    shares: count(card.shares),
    posted: card.postedAt ?? null,
    reference: card.id,
    housing: null,
    rotation: null,
    contract: null,
    engagement: null,
    needs: [],
    video: null,
    videoLink: null,
    fit: publicFitFacts(card, trades),
    shift: null,
    hours: null,
    travel: null,
    tradeNo: card.trade?.no?.trim() || null,
    norwegianRequired: card.norwegianRequired === true,
    certificate: "",
    nextStep: "",
    advert: { id: card.id, trade, place, tone, payStated },
  };
}

/**
 * The feed: our own jobs first, in the board's order, then the open public
 * adverts newest first, as the list orders them by default (sortFacts "new").
 * An advert that closed at the source is not in it, so it leaves at the next load.
 */
export function glimtFeedJobs(own: readonly GlimtJob[], market: readonly MarketSiteCard[], trades: readonly GlimtTrade[]): GlimtJob[] {
  const time = (c: MarketSiteCard) => {
    const ms = c.postedAt ? Date.parse(c.postedAt) : NaN;
    return Number.isFinite(ms) ? ms : 0;
  };
  const open = market.filter((c) => c && c.kind === "market" && c.state === "open").sort((a, b) => time(b) - time(a));
  return [...own, ...open.map((c) => glimtPublicOf(c, trades))];
}
