/**
 * The pieces every JobPosting on this site shares (Google for Jobs, owner's yes of 23 December 2026).
 *
 * Google's own rules, read 23 December 2026 from
 * developers.google.com/search/docs/appearance/structured-data/job-posting:
 * - hiringOrganization is the company offering the job; when it hires anonymously
 *   ("a staffing agency on behalf of an anonymous employer") the name is the
 *   literal value "confidential".
 * - validThrough is required when the posting has an expiry, and left out when
 *   it never expires or the expiry is unknown.
 * - jobLocation needs addressCountry plus a locality or a region; never a
 *   country written as a town.
 * Norway is not on Google's list of regions with the job search experience on
 * that date; the markup still serves searchers in the listed countries (Denmark,
 * Germany, Portugal, the United Kingdom...) and other job engines that read it.
 */

export const SITE = "https://www.arbeidmatch.no";

/** The literal Google asks for when the employer is not named. */
export const CONFIDENTIAL = "confidential";

/** The JSON for a script tag: "<" escaped so no field can close the tag. */
export function ldJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** A stated amount, or null: a missing, zero or unreadable figure states nothing. */
export function amount(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** "+01:00" in winter, "+02:00" in summer: Oslo's offset on that day. */
function osloOffset(day: string): string {
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Oslo", timeZoneName: "longOffset" })
    .formatToParts(new Date(`${day}T12:00:00Z`))
    .find((p) => p.type === "timeZoneName")?.value;
  const m = /GMT([+-]\d{2}:\d{2})/.exec(name ?? "");
  return m ? m[1] : "+01:00";
}

/**
 * The last moment of a deadline day in Oslo, as ISO 8601 with its offset
 * ("2027-01-05T23:59:59+01:00"). Null for anything that is not a yyyy-mm-dd day
 * (a rolling or "as soon as possible" deadline has no expiry to state).
 */
export function osloEndOfDay(value: unknown): string | null {
  const day = typeof value === "string" ? value.trim().slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) return null;
  return `${day}T23:59:59${osloOffset(day)}`;
}

/** The earlier of two ISO moments; either may be missing. */
export function earliest(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(a) <= Date.parse(b) ? a : b;
}

/** The Oslo calendar day (yyyy-mm-dd) of a stored moment, or null when there is none. */
export function dayOf(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) return null;
  // en-CA writes yyyy-mm-dd; the day is Oslo's, so 00:30 on the 20th in Oslo stays the 20th.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
}

/**
 * Norway's counties (fylker) from 1 January 2024, when Viken, Vestfold og
 * Telemark and Troms og Finnmark were split again. Source: Regjeringen,
 * "Fylkesinndelingen fra 2024", read 14 December 2026 (ORDER 1066).
 */
export const NORWAY_COUNTIES: readonly string[] = [
  "Agder",
  "Akershus",
  "Buskerud",
  "Finnmark",
  "Innlandet",
  "Møre og Romsdal",
  "Nordland",
  "Oslo",
  "Rogaland",
  "Telemark",
  "Troms",
  "Trøndelag",
  "Vestfold",
  "Vestland",
  "Østfold",
];

/** "Oslo and the surrounding areas", "Bergen og omegn": the town itself is the work place a search engine can read. */
const SURROUNDINGS = /[\s,]+(?:and|og|&)\s+(?:the\s+)?(?:surrounding\s+areas?|surroundings|omegn|omegnen|omkringliggende\s+områder)\s*$/i;

export type PlaceParts = { addressLocality?: string; addressRegion?: string };

/**
 * The place, and its county when the location ends with one (ORDER 1066):
 * "Fyresdal Telemark" is Fyresdal in Telemark. Anything else stays whole in
 * addressLocality, and no county is ever added that the location does not
 * state (his rule of 12 December 2026: a job's place is only the advert's own).
 * A missing place is empty: Norway is a country, never written as a town.
 */
export function placeOf(location: string | null | undefined): PlaceParts {
  const where = String(location ?? "").trim().replace(SURROUNDINGS, "").trim();
  if (!where || /^(norway|norge|noreg)$/i.test(where)) return {};
  for (const county of NORWAY_COUNTIES) {
    if (where.toLowerCase() === county.toLowerCase() && county !== "Oslo") return { addressRegion: county };
    if (where.length <= county.length) continue;
    const tail = where.slice(-county.length);
    const before = where.slice(0, -county.length);
    if (tail.toLowerCase() !== county.toLowerCase() || !/[\s,]$/.test(before)) continue;
    const rest = before.replace(/[\s,]+$/, "").trim();
    if (rest) return { addressLocality: rest, addressRegion: county };
  }
  return { addressLocality: where };
}

/** A Place in Norway, or null when the parts name neither a town nor a county. */
export function norwayPlace(parts: PlaceParts & { postalCode?: string; streetAddress?: string }): Record<string, unknown> | null {
  if (!parts.addressLocality && !parts.addressRegion) return null;
  return { "@type": "Place", address: { "@type": "PostalAddress", ...parts, addressCountry: "NO" } };
}
