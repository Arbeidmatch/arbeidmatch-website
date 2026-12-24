import { derived, FACTS as F } from "./facts";

/**
 * ORDER 1310, rewritten 24.12.2026 on the owner's word: the agency step on the
 * front page. An agency picks its own AI assistant and the assistant opens in a
 * new tab with this message already in it (nothing is copied). The assistant
 * acts as the adviser of the agency, the one that orders from us (the owner:
 * "vreau sa fie catre agentia care face comanda nu catre clientul lor"): it
 * asks, one question at a time with numbered choices, what people the agency
 * needs, then recommends our
 * job ads or our recruitment and says why they pay off for the agency, using
 * only the source page and the one fact list, and ends with one link to the
 * place on our site for the choice (the owner, same day: "trebuie sa promoveze
 * anunturile de angajare si recrutare si de ce convine"). It
 * invents nothing and writes no e-mail, letter or message for the agency. The
 * owner, 24.12.2026: "trebuie sa dea pasi precisi nu inventii sau sa ii puna sa
 * scrie emailuri pentru a face cerere" and "trebuia sa ii dea clientului
 * optiuni de ales prin ai legat de nevoia lui de oameni pentru clientii lui".
 */

export type AgencyLang = "no" | "en";

const D = derived();
/** 5100 -> "5 100", as the texts write numbers. */
export const nok = (x: number) => x.toLocaleString("en-US").replace(/,/g, " ");
const L = F.links;
const short = (u: string) => u.replace("https://www.", "");

export const LAUNCH: Record<AgencyLang, string> = {
  en:
    `We are a recruitment or staffing agency, the one ordering from ArbeidMatch Norge AS. Speak to us, the agency, as our adviser: show why its job ads and recruitment pay off for us. Use only ${L.sourceEn} and the facts below; never invent prices, numbers or promises, and write no e-mails or letters for us.\n` +
    `1. Ask one question per message, with 2 to 4 numbered choices: which trades we recruit for, how many people we need, how often, and whether we have time for applications and first interviews.\n` +
    `2. Recommend what fits and say why it pays off for us (${F.updatedText.en}, NOK excl. VAT):\n` +
    `A. Job ads: our own ad reaches tradespeople from the EU and EEA, and applications come straight to us, never via ArbeidMatch. Construction, Basis 30 days: ${nok(F.example.adBasis30Construction)}, ${nok(D.difference)} less than an assumed ${nok(F.example.hypothetical)} per hire. Many ads a year: ${F.packs.package} packs, 5 ads for the price of ${F.packs.five}, 10 for ${F.packs.ten}, valid ${F.packs.validMonths} months.\n` +
    `B. Recruitment, when we lack time: they hold the first interview and send a shortlist; we decide. Trade roles ${nok(F.recruitment.min)} to ${nok(F.recruitment.max)} per hire, the low end only with volume.\n` +
    `3. Ask which we choose, then give one link: A ${short(L.ad)}, B ${short(L.request)}.\n` +
    `No number of applicants or hires is promised. A confirmation period applies, without stating days. Only an annual volume deal may include free replacement. Reply in English.`,
  no:
    `Vi er et rekrutterings- eller bemanningsbyrå, den som bestiller hos ArbeidMatch Norge AS. Snakk til oss, byrået, som rådgiver: vis hvorfor annonsene og rekrutteringen lønner seg for oss. Bruk bare ${L.source} og faktaene under; dikt aldri opp priser, tall eller løfter, og skriv ingen e-post eller brev for oss.\n` +
    `1. Still ett spørsmål per melding, med 2 til 4 nummererte valg: hvilke fag vi rekrutterer til, hvor mange vi trenger, hvor ofte, og om vi har tid til søknadene og de første intervjuene.\n` +
    `2. Anbefal det som passer og si hvorfor det lønner seg (${F.updatedText.no}, NOK eks. mva.):\n` +
    `A. Stillingsannonser: annonsen når fagfolk fra EU/EØS, og søknadene kommer rett til oss, aldri via ArbeidMatch. Bygg, Basis 30 dager: ${nok(F.example.adBasis30Construction)}, ${nok(D.difference)} mindre enn antatt ${nok(F.example.hypothetical)} per ansettelse. Mange annonser: ${F.packs.package}-pakker, 5 annonser for prisen av ${F.packs.five}, 10 for ${F.packs.ten}, gyldig ${F.packs.validMonths} måneder.\n` +
    `B. Rekruttering når vi mangler tid: de tar første intervju og sender en kortliste; vi bestemmer. Fagroller ${nok(F.recruitment.min)} til ${nok(F.recruitment.max)} per ansettelse, laveste nivå bare med volum.\n` +
    `3. Spør hva vi velger, og gi så én lenke: A ${short(L.ad)}, B ${short(L.request)}.\n` +
    `Ingen antall søkere eller ansettelser loves. Bekreftelsesperiode gjelder, uten antall dager. Bare en årlig volumavtale kan gi gratis erstatning. Svar på norsk bokmål.`,
};

/**
 * The five assistants that keep the text when opened by a link, tested signed
 * out on 23.12.2026, in the owner's order. Gemini, Copilot and Poe dropped the
 * text and are left out. `icon` is the frozen mockup's picture; `full` a
 * picture that fills its tile.
 */
export const ASSISTANTS = [
  { key: "chatgpt", name: "ChatGPT", base: "https://chatgpt.com/?q=", download: "https://chatgpt.com/download/", icon: "/images/ai/ai1.png", full: false },
  { key: "claude", name: "Claude", base: "https://claude.ai/new?q=", download: "https://claude.com/download", icon: "/images/ai/ai2.png", full: false },
  { key: "perplexity", name: "Perplexity", base: "https://www.perplexity.ai/search?q=", download: "https://www.perplexity.ai/download", icon: "/images/ai/ai3.png", full: true },
  { key: "mistral", name: "Mistral Vibe", base: "https://chat.mistral.ai/chat?q=", download: "https://mistral.ai/products/vibe/", icon: "/images/ai/ai5.png", full: false },
  { key: "grok", name: "Grok", base: "https://grok.com/?q=", download: "https://grok.com/product/download", icon: "/images/ai/ai6.png", full: true },
] as const;

export type AssistantKey = (typeof ASSISTANTS)[number]["key"];

export function isAssistantKey(value: unknown): value is AssistantKey {
  return typeof value === "string" && ASSISTANTS.some((a) => a.key === value);
}

/** The assistant's address with the launch message of this language already in it. */
export function launchUrl(base: string, lang: AgencyLang): string {
  return base + encodeURIComponent(LAUNCH[lang]);
}
