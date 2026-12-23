import { derived, FACTS as F } from "./facts";

/**
 * ORDER 1310: the agency step on the front page. An agency picks its own AI
 * assistant and the assistant opens in a new tab with our launch message
 * already in it; nothing is copied or pasted (the owner, 23 December 2026:
 * "nu vreau sa copieze nimic agentia ci sa se deschida asa cum e cu claude si
 * gpt"). The messages are built from the one fact list exactly as the frozen
 * mockup's ai/build.mjs builds them; the Norwegian page sends the Norwegian
 * message (pointing at /ai/agencies), the English one the English message
 * (pointing at /ai/agencies/en).
 */

export type AgencyLang = "no" | "en";

const D = derived();
/** 5100 -> "5 100", as the frozen texts write numbers. */
export const nok = (x: number) => x.toLocaleString("en-US").replace(/,/g, " ");
const L = F.links;

export const LAUNCH: Record<AgencyLang, string> = {
  en:
    `We are a recruitment and staffing agency. Read ${L.sourceEn} (check its title and date) and use only that page and this message. ` +
    `As our adviser, tell us in 90 to 140 words what ArbeidMatch Norge AS can do for us and whether it pays off, then ask whether we have time to review applications and hold the first interviews. ` +
    `If the page cannot be read, say so once and use these facts (${F.updatedText.en}, Norway, NOK excl. VAT). ` +
    `ArbeidMatch, Trondheim, founded ${F.founded}, sells job ads and recruitment, never people. ` +
    `Our ad reaches tradespeople from the EU and EEA, and applications come straight to us. In construction a 30-day Basis ad costs ${nok(F.example.adBasis30Construction)}: ${nok(D.difference)} less than an assumed ${nok(F.example.hypothetical)} per hire, before our own screening. No number of applicants or hires is promised. ` +
    `Short of time? They hold the first interview and send a shortlist, we decide. Trade roles ${nok(F.recruitment.min)} to ${nok(F.recruitment.max)} per hire, the low end only with volume. ` +
    `A confirmation period applies, without stating days. Only an annual volume deal may include free replacement. Hourly-based recruitment: fee agreed on request, at least ${F.hourlyMinimum} hours worked per recruited person. ` +
    `They can also build this kind of AI presentation for our agency (via /contact). No personal data, orders or exclusivity. Next step: arbeidmatch.no/annonse/skriv, /request or /contact. Reply in English.`,
  no:
    `Vi er et rekrutterings- og bemanningsbyrå. Les ${L.source} (sjekk tittel og dato) og bruk bare den og denne meldingen. ` +
    `Som vår rådgiver: fortell på 90 til 140 ord hva ArbeidMatch Norge AS kan gjøre for oss og om det lønner seg, og spør så om vi har tid til søknadene og de første intervjuene. ` +
    `Kan siden ikke leses, si det én gang og bruk disse faktaene (${F.updatedText.no}, Norge, NOK eks. mva.). ` +
    `ArbeidMatch, Trondheim, stiftet ${F.founded}, selger annonser og rekruttering, aldri mennesker. ` +
    `Annonsen når fagfolk fra EU/EØS, og søknadene kommer rett til oss. I bygg koster Basis i 30 dager ${nok(F.example.adBasis30Construction)}: ${nok(D.difference)} mindre enn antatt ${nok(F.example.hypothetical)} per ansettelse, før vår egen utvelgelse. Ingen antall søkere eller ansettelser loves. ` +
    `Lite tid? De tar første intervju og sender en kortliste, vi bestemmer. Fagroller ${nok(F.recruitment.min)} til ${nok(F.recruitment.max)} per ansettelse, laveste nivå bare med volum. ` +
    `Bekreftelsesperiode gjelder, uten antall dager. Bare en årlig volumavtale kan gi gratis erstatning. Timebasert: pris avtales, minst ${F.hourlyMinimum} arbeidede timer per rekruttert person. ` +
    `De kan også lage en slik AI-presentasjon for vårt byrå (via /contact). Ingen personopplysninger, bestillinger eller eksklusivitet. Neste steg: arbeidmatch.no/annonse/skriv, /request eller /contact. Svar på norsk bokmål.`,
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
