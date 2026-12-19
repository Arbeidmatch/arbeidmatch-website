import { unstable_cache } from "next/cache";

import { BOARD_TAG, type PublicJob } from "@/lib/jobs-fetch";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";

/**
 * Firm adverts on the board (JobbOS, the form of 18 December 2026 at /annonse/skriv).
 *
 * A firm writes the advert, the owner approves it, the invoice is ordered and
 * JobbOS puts it live. The public view `jobbos.public_adverts` is the only thing
 * read here: it shows an advert only after the launch, never one of a test firm,
 * and never the firm's contact or invoicing (migration 021). The candidate
 * applies at the firm, by its link, e-mail, telephone or SMS; nothing goes
 * through RecOS.
 *
 * The page of one advert is /jobb/<slug>: /jobs/<x> belongs to the trade and
 * town pages and /stilling/<slug> to our own jobs.
 */

export const FIRM_ADVERT_SECONDS = 60;
const SITE = "https://www.arbeidmatch.no";

/** The answers of the form, as the public view gives them. */
export type FirmAdvertContent = {
  format?: string;
  number?: string;
  title?: string;
  headline?: string;
  desc?: string;
  tasks?: string;
  who?: string;
  offer?: string;
  about?: string;
  web?: string;
  places?: Array<string | { name?: string }>;
  city?: string;
  street?: string;
  postcode?: string;
  type?: string;
  extent?: string;
  pct?: string;
  sector?: string;
  arr?: string[] | string;
  wdays?: string[];
  whours?: string[];
  start?: string;
  startDate?: string;
  deadline?: string;
  deadlineDate?: string;
  count?: number;
  payKind?: string;
  pay0?: string;
  pay1?: string;
  pay2?: string;
  per?: string;
  ben?: string[];
  req?: string[];
  wlang?: string[];
  lic?: string[];
  certs?: string[];
  pre?: string;
  qs?: Array<{ k: string; must?: boolean }>;
  apply?: string[];
  applyLink?: string;
  applyMail?: string;
  applyTel?: string;
  logoPath?: string;
  photoPath?: string;
  industry?: string;
  bransje?: string;
};

export type FirmAdvert = {
  id: string;
  slug: string;
  package: string | null;
  publishedAt: string | null;
  liveUntil: string | null;
  firm: string;
  homepage: string | null;
  content: FirmAdvertContent;
};

type Row = {
  id: string;
  firm_id: string;
  slug: string | null;
  content: FirmAdvertContent | null;
  package: string | null;
  live_from: string | null;
  live_until: string | null;
  published_at: string | null;
};

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => clean(x)).filter((x) => x && x !== "Annet") : []);
const ddmmyyyy = (iso: string) => {
  const p = iso.split("-");
  return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : iso;
};

async function readAll(): Promise<FirmAdvert[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const db = admin.schema("jobbos");
  const { data, error } = await db
    .from("public_adverts")
    .select("id,firm_id,slug,content,package,live_from,live_until,published_at")
    .order("published_at", { ascending: false })
    .limit(500);
  if (error || !data) return [];
  const rows = (data as Row[]).filter((r) => r.slug && r.content && r.content.format === "firm-advert-v2");
  if (!rows.length) return [];
  const { data: firms } = await db.from("public_firms").select("id,name,homepage").in("id", [...new Set(rows.map((r) => r.firm_id))]);
  const byId = new Map(((firms ?? []) as Array<{ id: string; name: string | null; homepage: string | null }>).map((f) => [f.id, f]));
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug as string,
    package: r.package,
    publishedAt: r.published_at ?? r.live_from,
    liveUntil: r.live_until,
    firm: clean(byId.get(r.firm_id)?.name),
    homepage: byId.get(r.firm_id)?.homepage ?? null,
    content: r.content as FirmAdvertContent,
  }));
}

/** Every live firm advert, newest first; empty when the database cannot be read. */
export const fetchFirmAdverts = unstable_cache(
  async () => {
    try {
      return await readAll();
    } catch {
      return [];
    }
  },
  ["jobbos-firm-adverts"],
  { revalidate: FIRM_ADVERT_SECONDS, tags: [BOARD_TAG] },
);

export async function fetchFirmAdvert(slug: string): Promise<FirmAdvert | null> {
  return (await fetchFirmAdverts()).find((a) => a.slug === slug) ?? null;
}

export const firmAdvertPath = (slug: string) => `/jobb/${encodeURIComponent(slug)}`;

/** The pay as the form wrote it: "285 kr/time", "40 000-48 000 kr/måned", or empty. */
export function payText(c: FirmAdvertContent): string {
  const v = c.payKind === "Fast lønn" ? clean(c.pay0) : clean(c.pay1) || clean(c.pay2) ? `${clean(c.pay1)}-${clean(c.pay2)}` : "";
  return v ? `${v} kr${c.per ? `/${c.per}` : ""}` : "";
}

export function placeText(c: FirmAdvertContent): string {
  const places = (c.places ?? []).map((p) => (typeof p === "string" ? p : clean(p?.name))).filter(Boolean);
  return places.length ? places.join(", ") : clean(c.city);
}

export function extentText(c: FirmAdvertContent): string {
  if (c.extent === "Deltid") return `Deltid${clean(c.pct) ? ` ${clean(c.pct).replace(/\s*%?$/, "")} %` : ""}`;
  return clean(c.extent);
}

export function startText(c: FirmAdvertContent): string {
  return c.start === "Dato" ? (c.startDate ? ddmmyyyy(c.startDate) : "") : clean(c.start);
}

export function deadlineText(c: FirmAdvertContent): string {
  return c.deadline === "Dato" ? (c.deadlineDate ? ddmmyyyy(c.deadlineDate) : "") : clean(c.deadline);
}

export function workTimeText(c: FirmAdvertContent): string {
  return (Array.isArray(c.arr) ? c.arr : [c.arr])
    .map((x) => clean(x))
    .filter((x) => x && x !== "Annet")
    .map((x) => (x.startsWith("Rotasjon") ? "Rotasjon" : x))
    .join(", ");
}

/** What the advert asks of the candidate, as short pills. */
export function requirementPills(c: FirmAdvertContent): string[] {
  return [...list(c.req), ...list(c.wlang), ...list(c.lic).map((x) => `Førerkort ${x}`), ...list(c.certs)];
}

/** One pre-screening question in words, as the form's preview asks it. */
export function questionText(key: string): string {
  const i = key.indexOf(":");
  const [a, v] = i < 0 ? [key, ""] : [key.slice(0, i), key.slice(i + 1)];
  if (a === "own") return v;
  if (a === "req") {
    if (v === "Rett til å jobbe i Norge") return "Har du rett til å jobbe i Norge?";
    if (v === "Fagbrev") return "Har du fagbrev?";
    if (v === "2 års erfaring") return "Har du minst 2 års erfaring i yrket?";
    return `Oppfyller du kravet: ${v}?`;
  }
  if (a === "lang") return `Snakker du ${v.toLowerCase()}?`;
  if (a === "lic") return `Har du førerkort ${v}?`;
  if (a === "cert") return `Har du kurs eller sertifikat for ${v.toLowerCase()}?`;
  if (a === "start") return `Kan du starte ${ddmmyyyy(v)}?`;
  return key;
}

export type ApplyWay = { kind: "link" | "mail" | "tel" | "sms"; href: string; label: string };

/** The ways to apply the firm chose, each one only when its address is a real one. */
export function applyWays(c: FirmAdvertContent): ApplyWay[] {
  const ways = c.apply?.length ? c.apply : ["Ekstern lenke"];
  const out: ApplyWay[] = [];
  const link = clean(c.applyLink);
  const mail = clean(c.applyMail);
  const tel = clean(c.applyTel).replace(/[^\d+]/g, "");
  if (ways.includes("Ekstern lenke") && /^https?:\/\/\S+$/i.test(link)) out.push({ kind: "link", href: link, label: "Søk" });
  if (ways.includes("E-post") && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(mail)) {
    out.push({ kind: "mail", href: `mailto:${mail}?subject=${encodeURIComponent(`Søknad: ${clean(c.title)} (${clean(c.number)})`)}`, label: "E-post" });
  }
  if (ways.includes("Telefon") && tel.length >= 8) out.push({ kind: "tel", href: `tel:${tel}`, label: "Ring" });
  if (ways.includes("SMS") && tel.length >= 8) out.push({ kind: "sms", href: `sms:${tel}`, label: "SMS" });
  return out;
}

export const pictureUrl = (slug: string, kind: "logo" | "photo") => `${SITE}${firmAdvertPath(slug)}/bilde/${kind}`;

/** The advert as a row of the board, beside our own jobs. */
export function firmAdvertJob(a: FirmAdvert): PublicJob & { href: string } {
  const c = a.content;
  const pay = c.payKind === "Fast lønn" && c.per === "time" ? Number(clean(c.pay0).replace(/\D/g, "")) : NaN;
  return {
    id: `firm-${a.id}`,
    href: firmAdvertPath(a.slug),
    title: clean(c.title) || "Stilling",
    category: null,
    location: placeText(c) || null,
    country: "Norway",
    hourly_rate_offer: Number.isFinite(pay) && pay > 0 ? pay : null,
    salary_fixed: null,
    salary_range_min: null,
    salary_range_max: null,
    salary_mode: null,
    accommodation_provided: null,
    rotation: null,
    shift_type: null,
    required_driver_licenses: list(c.lic),
    public_applies: null,
    public_views: null,
    public_likes: null,
    public_slug: null,
    public_show_company: true,
    external_image_url: null,
    published_at: a.publishedAt,
    created_at: a.publishedAt,
    reference: clean(c.number) || null,
    image_url: c.photoPath ? pictureUrl(a.slug, "photo") : null,
    image_kind: "photo",
    has_own_photo: Boolean(c.photoPath),
    employer_label: a.firm || null,
    employer_kind: "client_named",
    engagement: "recruitment",
    public_requires_norwegian: list(c.wlang).includes("Norsk") ? true : null,
  };
}
