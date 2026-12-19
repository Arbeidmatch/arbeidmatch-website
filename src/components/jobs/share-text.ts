import type { MarketLang } from "@/lib/market-jobs/i18n";

/**
 * His words, 19 December 2026: "la share sa aiba si textul care pleaca o data
 * cu linkul ... si chiar si primul comentariu daca se poate", so a person who
 * shares a job sends it whole, without writing anything.
 *
 * - `post`: the post's own text, without the link (Facebook draws the link as
 *   its card; the link in the text would be said twice).
 * - `full`: the post and the link under it, for WhatsApp, Messenger, the
 *   phone's share sheet and Copy.
 * - `comment`: the first comment under a Facebook post, with the link.
 *
 * Only what the job itself says: the title, the place and a stated pay. A pay
 * line without a number ("Agreed at interview") is left out.
 */
export type ShareFacts = { title: string; url: string; place?: string | null; pay?: string | null };

const WORDS: Record<MarketLang, { job: string; eu: string; apply: string; here: string }> = {
  en: { job: "Job in Norway", eu: "Open to EU/EEA citizens.", apply: "Read the advert and apply on ArbeidMatch.", here: "Apply here" },
  no: { job: "Jobb i Norge", eu: "For EU/EØS-borgere.", apply: "Les annonsen og søk via ArbeidMatch.", here: "Søk her" },
  ro: { job: "Job în Norvegia", eu: "Pentru cetățeni UE/SEE.", apply: "Citește anunțul și aplică pe ArbeidMatch.", here: "Aplică aici" },
};

export function shareTexts(facts: ShareFacts, lang: MarketLang = "en"): { post: string; full: string; comment: string } {
  const w = WORDS[lang] ?? WORDS.en;
  const title = facts.title.trim();
  const place = (facts.place ?? "").trim();
  // The title of a market job already ends in its town ("Plumber - Bergen").
  const head = place && !title.toLowerCase().includes(place.toLowerCase()) ? `${title}, ${place}` : title;
  const pay = (facts.pay ?? "").trim();
  const lines = [`${w.job}: ${head}`, /\d/.test(pay) ? pay : "", w.eu, w.apply].filter(Boolean);
  const post = lines.join("\n");
  return { post, full: `${post}\n${facts.url}`, comment: `${w.here}: ${facts.url}` };
}
