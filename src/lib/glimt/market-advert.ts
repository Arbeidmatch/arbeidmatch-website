/**
 * A PUBLIC ADVERT FOR GLIMT'S DETAILS AND ITS RECOMMEND ME (ORDER 860).
 *
 * The market job page's own rules, in English, from the same record: Check if I
 * fit with the questions as the English page asks them (fitQuestionShown), the
 * key facts as its Key facts card lists them (keyFactRows), and the advert's
 * words as its advert block chooses them (advertFor: the stored English, else
 * the employer's own words). Nothing worked out from the text, nothing added.
 * Pure.
 */

import { MARKET_TEXTS, fitQuestionShown } from "@/lib/market-jobs/i18n";
import { advertFor, keyFactRows, marketCardView, type AboutRow } from "@/lib/market-jobs/pure";
import type { FitQuestion, MarketSiteDetail } from "@/lib/market-jobs/types";

export type GlimtAdvertSection = { title: string; paragraphs: string[]; items: string[] };

export type GlimtMarketAdvert = {
  /** "closed" when it closed at the source since the feed was read: Details then says so and offers nothing. */
  state: "open" | "closed";
  fit: FitQuestion[];
  pay: string;
  facts: AboutRow[];
  sections: GlimtAdvertSection[];
  /** The words shown are a translation of the employer's: the page's note and the link to the source go with them. */
  translated: boolean;
  /** "nb" when the words shown are the employer's Norwegian. */
  wordsLang: "en" | "nb";
  sourceUrl: string | null;
  /** The employer's own application page, else the advert (ORDER 619); null when closed. */
  applyUrl: string | null;
};

export function glimtMarketAdvertOf(job: MarketSiteDetail): GlimtMarketAdvert {
  const t = MARKET_TEXTS.en;
  const v = marketCardView(job, false, "en");
  const { words, wordsLang, note } = advertFor(job, "en");
  const prose = words.prose ?? { about: [], tasks: [], requirements: [], gives: [] };
  const sections: GlimtAdvertSection[] = [
    { title: t.aboutPosition, paragraphs: prose.about, items: [] },
    { title: t.theWork, paragraphs: prose.tasks, items: words.tasks },
    { title: t.employerAsks, paragraphs: prose.requirements, items: words.requirements },
    { title: t.employerOffers, paragraphs: prose.gives, items: words.gives },
  ].filter((s) => s.paragraphs.length || s.items.length);
  const open = job.state === "open";
  return {
    state: open ? "open" : "closed",
    fit: open ? (job.fit ?? []).map((q) => ({ ...q, text: fitQuestionShown(q, "en") })) : [],
    pay: v.payStated && v.pay ? v.pay : t.payAgreed,
    facts: open ? keyFactRows(job, "en") : [],
    // ORDER 652: nothing of the advert stays once it closed at the source.
    sections: open ? sections : [],
    translated: note === "translation" || note === "translationOther",
    wordsLang: wordsLang === "no" ? "nb" : "en",
    sourceUrl: open ? (job.checkSourceUrl ?? null) : null,
    applyUrl: open ? (job.applyUrl !== undefined ? job.applyUrl : job.checkSourceUrl) ?? null : null,
  };
}
