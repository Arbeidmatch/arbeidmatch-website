/**
 * ORDER 1310, rewritten 24.12.2026 on the owner's word: the agency step on the
 * front page. An agency picks its own AI assistant and the assistant opens in
 * a new tab with this message already in it (nothing is copied). The message
 * gives the assistant exact steps to put the agency's client order on our site
 * as a job advert: it uses only what the order and the agency say, invents
 * nothing, writes no e-mail or letter to anyone, and ends with one link that
 * opens /annonse/skriv filled in (#utkast=, read in the browser by
 * scripts/annonse-form-draft.mjs). The agency checks the form, picks the
 * package and sends it itself. The safe road comes first (the owner, same
 * day: "trebuie facut prin mcp mai sigur si precis"): with our MCP connection
 * the assistant takes the form's own questions, finds the occupation and place
 * in the official lists, checks the advert against the rules and saves the
 * draft to the agency's account (src/lib/annonse/ai/tools.ts). The link is the
 * fallback for an assistant that cannot connect; the form asks for the rest
 * (headline, deadline) itself. The owner, 24.12.2026: "trebuie sa dea pasi
 * precisi nu inventii sau sa ii puna sa scrie emailuri pentru a face cerere.
 * Trebuie sa ia comanda clientului si sa o puna la noi pe site unde trebuie."
 */

export type AgencyLang = "no" | "en";

/** 5100 -> "5 100", as the source pages write numbers. */
export const nok = (x: number) => x.toLocaleString("en-US").replace(/,/g, " ");

/** Our MCP connection: the safe road, the draft saved straight to the agency's account. */
export const MCP_URL = "https://www.arbeidmatch.no/mcp";

/** The form address the finished block is sent to, URL-encoded after #utkast=. */
export const DRAFT_LINK = "https://www.arbeidmatch.no/annonse/skriv#utkast=";

/** The block labels the form reads (scripts/annonse-form-draft.mjs LABELS), in each language. */
export const BLOCK_LABELS: Record<AgencyLang, string[]> = {
  en: ["Country", "Job title", "Occupation", "Workplace", "Employment", "Hours", "Positions", "Start", "Pay", "Tasks", "Requirements", "We offer", "Language", "Driving licence", "Certificates"],
  no: ["Land", "Stillingstittel", "Yrke", "Arbeidssted", "Ansettelse", "Omfang", "Antall stillinger", "Oppstart", "Lønn", "Arbeidsoppgaver", "Krav", "Vi tilbyr", "Språk", "Førerkort", "Sertifikater"],
};

const block = (lang: AgencyLang) => ["=== ARBEIDMATCH ===", ...BLOCK_LABELS[lang].map((l) => `${l}:`), "=== SLUTT ==="].join("\n");

export const LAUNCH: Record<AgencyLang, string> = {
  en:
    `We are a recruitment or staffing agency. Put our client's order on ArbeidMatch as a job advert, following these steps exactly.\n` +
    `1. Ask us to paste the client's order.\n` +
    `2. Use only the order and our answers. Never invent pay, place, numbers, requirements or facts.\n` +
    `3. Ask for what is missing, one question per message: country, workplace, positions, start, pay (from-to, per hour or month), tasks, requirements. If we do not know, leave the line empty.\n` +
    `4. Do not write e-mails, letters or messages to anyone. Do not search the web.\n` +
    `5. Safest: if the ArbeidMatch connector (${MCP_URL}) is connected, use its get_form_questions, find_occupation, find_place and check_advert, show us the draft, and after our yes call save_draft and give us the link it returns.\n` +
    `6. If it is not connected, ask once whether we want to add it (guide: arbeidmatch.no/annonse/ai). If not, show the draft in this block and ask for our yes:\n` +
    `${block("en")}\n` +
    `Then give one link: ${DRAFT_LINK} followed by the whole block, URL-encoded.\n` +
    `7. The form opens filled in; we check it, pick the package and send it ourselves.\n` +
    `Reply in English.`,
  no:
    `Vi er et rekrutterings- eller bemanningsbyrå. Legg kundens bestilling inn hos ArbeidMatch som annonse, nøyaktig slik.\n` +
    `1. Be oss lime inn kundens bestilling.\n` +
    `2. Bruk bare bestillingen og svarene våre. Aldri dikt opp lønn, sted, tall, krav eller fakta.\n` +
    `3. Spør etter det som mangler, ett spørsmål per melding: land, arbeidssted, antall, oppstart, lønn (fra-til, per time eller måned), oppgaver, krav. Vet vi det ikke, la linjen stå tom.\n` +
    `4. Ikke skriv e-post, brev eller meldinger til noen. Ikke søk på nettet.\n` +
    `5. Tryggest: er ArbeidMatch-tilkoblingen (${MCP_URL}) koblet til, bruk get_form_questions, find_occupation, find_place og check_advert, vis oss utkastet, og etter vårt ja: kall save_draft og gi oss lenken den svarer.\n` +
    `6. Ellers: spør én gang om vi vil koble den til (veiledning: arbeidmatch.no/annonse/ai). Hvis ikke, vis utkastet i denne blokken og spør om vårt ja:\n` +
    `${block("no")}\n` +
    `Gi så én lenke: ${DRAFT_LINK} fulgt av hele blokken, URL-kodet.\n` +
    `7. Skjemaet åpnes ferdig utfylt; vi sjekker, velger pakke og sender selv.\n` +
    `Svar på norsk bokmål.`,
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
