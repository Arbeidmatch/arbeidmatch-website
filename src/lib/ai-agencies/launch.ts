import { derived, FACTS as F } from "./facts";

/**
 * ORDER 1310, rewritten 24.12.2026 on the owner's word: the agency step on the
 * front page. An agency picks its own AI assistant and the assistant opens in a
 * new tab with this message already in it (nothing is copied). The assistant
 * acts as the agency's adviser: it asks, one question at a time with numbered
 * choices, what people the agency needs for its clients, then offers only the
 * ArbeidMatch services that fit, with their prices from the one fact list, and
 * ends with exactly one link to the place on our site for the choice. It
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
    `We are a recruitment or staffing agency and need people for our clients. Be our adviser on ArbeidMatch Norge AS. Use only ${L.sourceEn} and the facts below; never invent prices, numbers or promises, and write no e-mails or letters for us.\n` +
    `1. Ask one question per message, with 2 to 4 numbered choices: which trade, how many people, where and when, and whether we have time to review applications and hold first interviews.\n` +
    `2. Then show only the options that fit, with prices (${F.updatedText.en}, NOK excl. VAT):\n` +
    `A. Job ad: reaches tradespeople from the EU and EEA, applications come straight to us. Construction, Basis 30 days: ${nok(F.example.adBasis30Construction)}, ${nok(D.difference)} less than an assumed ${nok(F.example.hypothetical)} per hire.\n` +
    `B. Recruitment: they hold the first interview and send a shortlist, we decide. Trade roles ${nok(F.recruitment.min)} to ${nok(F.recruitment.max)} per hire, the low end only with volume.\n` +
    `C. Hourly-based recruitment: fee agreed on request, at least ${F.hourlyMinimum} hours worked per recruited person.\n` +
    `3. Ask which we choose, then give exactly one link: A ${short(L.ad)}, B ${short(L.request)}, C ${short(L.contact)}. We fill in the need there ourselves.\n` +
    `No number of applicants or hires is promised. A confirmation period applies, without stating days. Only an annual volume deal may include free replacement. Reply in English.`,
  no:
    `Vi er et rekrutterings- eller bemanningsbyrå og trenger folk til kundene våre. Vær vår rådgiver om ArbeidMatch Norge AS. Bruk bare ${L.source} og faktaene under; dikt aldri opp priser, tall eller løfter, og skriv ingen e-post eller brev for oss.\n` +
    `1. Still ett spørsmål per melding, med 2 til 4 nummererte valg: hvilket fag, hvor mange, hvor og når, og om vi har tid til søknadene og de første intervjuene.\n` +
    `2. Vis så bare valgene som passer, med pris (${F.updatedText.no}, NOK eks. mva.):\n` +
    `A. Stillingsannonse: når fagfolk fra EU/EØS, søknadene kommer rett til oss. Bygg, Basis 30 dager: ${nok(F.example.adBasis30Construction)}, ${nok(D.difference)} mindre enn antatt ${nok(F.example.hypothetical)} per ansettelse.\n` +
    `B. Rekruttering: de tar første intervju og sender en kortliste, vi bestemmer. Fagroller ${nok(F.recruitment.min)} til ${nok(F.recruitment.max)} per ansettelse, laveste nivå bare med volum.\n` +
    `C. Timebasert rekruttering: pris avtales, minst ${F.hourlyMinimum} arbeidede timer per rekruttert person.\n` +
    `3. Spør hva vi velger, og gi så nøyaktig én lenke: A ${short(L.ad)}, B ${short(L.request)}, C ${short(L.contact)}. Behovet fyller vi inn der selv.\n` +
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
