/**
 * The advert form's questions (the approved page of 18 December 2026,
 * docs/mockups/firm-advert-2026-12-18.html), as the firm's own assistant reads
 * them through arbeidmatch.no/mcp. The keys and values are the form's own: an
 * advert the assistant saves opens in the form with every answer in place.
 */
import data from "./form-data.json";

type FormData = { roles: [string, string][]; groups: Record<string, string>; places: [string, string][]; postcodes: Record<string, number> };
const D = data as unknown as FormData;

export type Field = {
  key: string;
  question: string;
  required: boolean;
  kind: "text" | "longtext" | "one" | "many" | "number" | "date" | "list";
  options?: readonly string[];
  note?: string;
};

export const FIELDS: readonly Field[] = [
  { key: "title", question: "Stillingstittel", required: true, kind: "text" },
  { key: "industry", question: "Yrke: koden fra yrkeslisten (find_occupation)", required: true, kind: "list", note: "One four-digit code, e.g. [\"7115\"]." },
  { key: "type", question: "Hvilken type ansettelse er det?", required: true, kind: "one", options: ["Fast stilling", "Vikariat", "Engasjement", "Prosjekt", "Sesong", "Feriejobb", "Lærling", "Trainee"] },
  { key: "extent", question: "Omfang", required: true, kind: "one", options: ["Heltid", "Deltid"] },
  { key: "pct", question: "Stillingsprosent (only for Deltid)", required: false, kind: "text" },
  { key: "count", question: "Antall stillinger", required: true, kind: "number", note: "1 to 50." },
  { key: "wdays", question: "Hvilke dager skal man kunne jobbe?", required: true, kind: "many", options: ["Ukedager", "Lørdag", "Søndag"] },
  { key: "whours", question: "Hvilken tid skal man kunne jobbe?", required: true, kind: "many", options: ["Dagtid", "Kveld", "Natt"] },
  { key: "arr", question: "Arbeidstidsordning", required: false, kind: "many", options: ["Vanlig arbeidstid", "Skift", "Turnus", "Rotasjon 14/14", "Vakt"] },
  { key: "start", question: "Oppstart", required: true, kind: "one", options: ["Snarest", "Om 2 uker", "Neste måned", "Etter avtale", "Dato"] },
  { key: "startDate", question: "Oppstart, dato (when start is Dato)", required: false, kind: "date", note: "yyyy-mm-dd" },
  { key: "places", question: "Hvor er arbeidsstedet? (find_place)", required: true, kind: "list", note: "Up to 6 place names exactly as find_place answers them." },
  { key: "street", question: "Gateadresse", required: false, kind: "text" },
  { key: "payKind", question: "Lønn", required: true, kind: "one", options: ["Fast lønn", "Fra-til"] },
  { key: "pay0", question: "Lønn (kr), for Fast lønn", required: false, kind: "text" },
  { key: "pay1", question: "Fra (kr), for Fra-til", required: false, kind: "text" },
  { key: "pay2", question: "Til (kr), for Fra-til", required: false, kind: "text" },
  { key: "per", question: "Per", required: true, kind: "one", options: ["time", "måned"] },
  { key: "tasks", question: "Hva skal personen gjøre i jobben? (Arbeidsoppgaver)", required: true, kind: "longtext" },
  { key: "who", question: "Hvem ser dere etter?", required: true, kind: "longtext" },
  { key: "offer", question: "Hva tilbyr dere?", required: true, kind: "longtext" },
  { key: "ben", question: "Det dere tilbyr i tillegg", required: false, kind: "many", options: ["Bolig", "Reise betalt", "Kost", "Arbeidsklær", "Pensjon", "Forsikring", "Betalt overtid", "Firmabil"] },
  { key: "wlang", question: "Arbeidsspråk", required: true, kind: "many", options: ["Norsk", "Skandinavisk", "Engelsk"] },
  { key: "req", question: "Krav", required: false, kind: "many", options: ["Rett til å jobbe i Norge", "Fagbrev", "2 års erfaring"] },
  { key: "lic", question: "Førerkort", required: false, kind: "many", options: ["B", "BE", "C1", "C", "CE", "D"] },
  { key: "certs", question: "Sertifikater og kurs", required: false, kind: "many", options: ["Truck", "Kran", "Fallsikring", "Varme arbeider", "Stillas", "HMS-kort", "Arbeidsvarsling"] },
  { key: "headline", question: "Skriv en kort overskrift", required: true, kind: "text", note: "At most 60 characters." },
  { key: "about", question: "Kort om bedriften", required: true, kind: "longtext", note: "At most 1000 characters." },
  { key: "web", question: "Nettside", required: false, kind: "text" },
  { key: "sector", question: "Sektor", required: false, kind: "one", options: ["Privat", "Offentlig"] },
  { key: "apply", question: "Hvordan skal kandidaten søke?", required: true, kind: "many", options: ["Ekstern lenke", "E-post", "Telefon", "SMS"] },
  { key: "applyLink", question: "Lenke (for Ekstern lenke)", required: false, kind: "text" },
  { key: "applyMail", question: "E-post (for E-post)", required: false, kind: "text" },
  { key: "applyTel", question: "Telefon (for Telefon or SMS)", required: false, kind: "text" },
  { key: "deadline", question: "Søknadsfrist", required: true, kind: "one", options: ["Snarest", "2 uker", "4 uker", "Dato"] },
  { key: "deadlineDate", question: "Søknadsfrist, dato (when deadline is Dato)", required: false, kind: "date", note: "yyyy-mm-dd" },
  { key: "pre", question: "Vil dere stille noen spørsmål først?", required: false, kind: "one", options: ["Ja", "Nei"] },
  { key: "qs", question: "Ja/nei-spørsmål før kontaktinformasjonen vises", required: false, kind: "list", note: "Up to 10 of {k, must}; k is req:<Krav>, lang:<Arbeidsspråk>, lic:<class>, cert:<name> or own:<question text>." },
  { key: "eng", question: "Engelsk versjon?", required: false, kind: "one", options: ["Ja", "Nei"] },
  { key: "engHead", question: "English headline", required: false, kind: "text" },
  { key: "engText", question: "English text", required: false, kind: "longtext" },
];

const KEYS = new Set(FIELDS.map((f) => f.key));
/** "Annet" is a chip of these lists on the page too. */
const WITH_OTHER = new Set(["type", "arr", "ben", "wlang", "req", "certs"]);
const ALLOWED = new Map(
  FIELDS.filter((f) => f.options).map((f) => [f.key, new Set([...(f.options ?? []), ...(WITH_OTHER.has(f.key) ? ["Annet"] : [])])]),
);
const LIST_KEYS = new Set(FIELDS.filter((f) => f.kind === "many" || f.kind === "list").map((f) => f.key));

/** Every bransje of the form (jobbos.department_tiers). */
export const BRANSJER: readonly string[] = [
  "Bil og verksted", "Bygg og anlegg", "Elektro", "Helse og omsorg", "Hotell, restaurant og service", "Håndverk",
  "Industri og produksjon", "Landbruk, skog og fiske", "Metall og mekanisk", "Renhold og avfall", "Transport og logistikk",
];

/** The bransje the form files an occupation under (the page's depOf). */
export function bransjeOf(code: string | undefined): string | null {
  if (!code || code === "Annet") return null;
  if (code === "8342" || code.startsWith("931")) return "Bygg og anlegg";
  if (code.startsWith("932")) return "Industri og produksjon";
  if (code.startsWith("933")) return "Transport og logistikk";
  if (code.startsWith("723")) return "Bil og verksted";
  const g: Record<string, string> = {
    "51": "Hotell, restaurant og service", "94": "Hotell, restaurant og service", "53": "Helse og omsorg",
    "61": "Landbruk, skog og fiske", "62": "Landbruk, skog og fiske", "92": "Landbruk, skog og fiske",
    "71": "Bygg og anlegg", "72": "Metall og mekanisk", "73": "Håndverk", "75": "Håndverk", "74": "Elektro",
    "81": "Industri og produksjon", "82": "Industri og produksjon", "83": "Transport og logistikk",
    "91": "Renhold og avfall", "96": "Renhold og avfall",
  };
  return g[code.slice(0, 2)] ?? null;
}

const fold = (s: string) => s.toLocaleLowerCase("nb").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Occupations of the official list the form uses, best matches first. */
export function findOccupation(query: string): { code: string; name: string; group: string; bransje: string | null }[] {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const hits = D.roles
    .map(([code, name]) => ({ code, name, f: fold(name) }))
    .filter((r) => r.f.includes(q))
    .sort((a, b) => Number(!a.f.startsWith(q)) - Number(!b.f.startsWith(q)) || a.name.length - b.name.length);
  const seen = new Set<string>();
  const out = [];
  for (const h of hits) {
    if (seen.has(h.name)) continue;
    seen.add(h.name);
    out.push({ code: h.code, name: h.name, group: D.groups[h.code] ?? "", bransje: bransjeOf(h.code) });
    if (out.length >= 10) break;
  }
  return out;
}

/** A Norwegian place by name or postcode: the place, its municipality and a postcode. */
export function findPlace(query: string): { place: string; municipality: string; postcode: string | null }[] {
  const q = query.trim();
  if (!q) return [];
  const codeOf = (n: number) => Object.keys(D.postcodes).find((c) => D.postcodes[c] === n) ?? null;
  if (/^\d{4}$/.test(q) && q in D.postcodes) {
    const [place, municipality] = D.places[D.postcodes[q]];
    return [{ place, municipality, postcode: q }];
  }
  const f = fold(q);
  return D.places
    .map((p, n) => ({ p, n, f: fold(p[0]) }))
    .filter((x) => x.f.startsWith(f) || fold(x.p[1]).startsWith(f))
    .sort((a, b) => Number(a.f !== f) - Number(b.f !== f) || a.p[0].length - b.p[0].length)
    .slice(0, 8)
    .map((x) => ({ place: x.p[0], municipality: x.p[1], postcode: codeOf(x.n) }));
}

/** The answers, kept to the form's own keys and shapes; anything else is dropped. */
export function cleanAnswers(raw: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!KEYS.has(k)) continue;
    const allowed = ALLOWED.get(k);
    if (LIST_KEYS.has(k)) {
      if (!Array.isArray(v)) continue;
      // Chips keep only the form's own values: the page draws them as they are.
      out[k] = k === "qs"
        ? v.filter((q) => q && typeof q === "object" && typeof (q as { k?: unknown }).k === "string").slice(0, 10)
            .map((q) => ({ k: String((q as { k: string }).k).slice(0, 200), must: Boolean((q as { must?: unknown }).must) }))
        : k === "industry"
          ? v.map(String).filter((x) => /^\d{4}$/.test(x)).slice(0, 1)
          : k === "places"
            ? v.map((x) => String(x).slice(0, 80)).filter((x) => findPlace(x).some((p) => p.place === x)).slice(0, 6)
            : allowed
              ? [...new Set(v.map(String).filter((x) => allowed.has(x)))]
              : [];
    } else if (allowed) {
      if (typeof v === "string" && allowed.has(v)) out[k] = v;
    } else if (k === "count") {
      const n = Math.round(Number(v));
      if (n >= 1 && n <= 50) out[k] = n;
    } else if (typeof v === "string" || typeof v === "number") {
      // Text as text: no markup reaches the page, pay as digits, dates as yyyy-mm-dd.
      const text = String(v).replace(/[<>]/g, "").slice(0, k === "about" ? 1000 : 4000);
      if (/^pay[012]$/.test(k)) out[k] = text.replace(/[^\d ]/g, "").trim().slice(0, 9);
      else if (k === "startDate" || k === "deadlineDate") {
        if (/^\d{4}-\d{2}-\d{2}$/.test(text)) out[k] = text;
      } else out[k] = text;
    }
  }
  if (typeof out.headline === "string") out.headline = (out.headline as string).slice(0, 60);
  const places = Array.isArray(out.places) ? (out.places as string[]).slice(0, 6) : [];
  if (places.length) {
    out.places = places;
    const first = findPlace(places[0])[0];
    if (first) {
      out.city = first.place;
      if (first.postcode) out.postcode = first.postcode;
    }
  }
  if (Array.isArray(out.qs) && (out.qs as unknown[]).length && !out.pre) out.pre = "Ja";
  return out;
}

/** What the form would still ask for before "Neste" lets the firm on (the page's MISS, advert steps). */
export function missingFields(a: Record<string, unknown>): string[] {
  const m: string[] = [];
  const e = (v: unknown) => !String(v ?? "").trim();
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const num = (v: unknown) => Number(String(v ?? "").replace(/\D/g, ""));
  if (e(a.title)) m.push("title");
  if (!list(a.industry).length) m.push("industry");
  else if (!bransjeOf(String(list(a.industry)[0]))) m.push("industry (no bransje for that code)");
  if (!a.type) m.push("type");
  if (!a.extent) m.push("extent");
  if (!list(a.wdays).length) m.push("wdays");
  if (!list(a.whours).length) m.push("whours");
  if (!a.start) m.push("start");
  if (a.start === "Dato" && e(a.startDate)) m.push("startDate");
  if (!list(a.places).length) m.push("places");
  if (!a.payKind) m.push("payKind");
  else if (a.payKind === "Fast lønn") { if (!(num(a.pay0) > 0)) m.push("pay0"); }
  else {
    if (!(num(a.pay1) > 0)) m.push("pay1");
    if (!(num(a.pay2) >= num(a.pay1)) || !a.pay2) m.push("pay2");
  }
  if (!a.per) m.push("per");
  if (e(a.tasks)) m.push("tasks");
  if (e(a.who)) m.push("who");
  if (e(a.offer) && !list(a.ben).length) m.push("offer");
  if (!list(a.wlang).length) m.push("wlang");
  if (e(a.headline)) m.push("headline");
  if (e(a.about)) m.push("about");
  const ap = list(a.apply);
  if (!ap.length) m.push("apply");
  if (ap.includes("Ekstern lenke") && !/^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(String(a.applyLink ?? ""))) m.push("applyLink");
  if (ap.includes("E-post") && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(a.applyMail ?? ""))) m.push("applyMail");
  if ((ap.includes("Telefon") || ap.includes("SMS")) && String(a.applyTel ?? "").replace(/\D/g, "").length < 8) m.push("applyTel");
  if (!a.deadline) m.push("deadline");
  if (a.deadline === "Dato" && e(a.deadlineDate)) m.push("deadlineDate");
  return m;
}
