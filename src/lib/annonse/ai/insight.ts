import "server-only";

import { jobbos } from "@/lib/annonse/firmAccount";

import { BRANSJER, bransjeOf } from "./form";
import type { Caller } from "./oauth";

/**
 * What a firm's assistant may read (ORDER 1334): the price of an advert, from
 * the rows the order is charged from (jobbos.price_list at the tier of the
 * Bransje, as submit_firm_advert prices it), and the firm's own adverts with
 * their anonymous daily counts.
 */

type Json = Record<string, unknown>;
const PRICED_COUNTRIES = ["no", "se", "dk"];
const DAYS = [15, 30, 60, 90];

export async function adPrice(args: Json, _caller: Caller, origin: string) {
  const country = String(args.country ?? "").trim().toLowerCase();
  const days = Number(args.days);
  if (!country) throw new Error("country is required");
  if (!DAYS.includes(days)) throw new Error("days must be 15, 30, 60 or 90");
  const form = `${origin}/annonse/skriv`;
  if (!PRICED_COUNTRIES.includes(country)) {
    return { country, days, prices: null, form, note: "ArbeidMatch has no advert price for this country. Prices exist for no, se and dk." };
  }
  const code = String(args.occupation ?? "").trim();
  const bransje = String(args.bransje ?? "").trim() || (code ? bransjeOf(code) ?? "" : "");
  if (!BRANSJER.includes(bransje)) throw new Error(`give a bransje (${BRANSJER.join("; ")}) or an occupation code from find_occupation`);
  const db = jobbos();
  if (!db) throw new Error("unavailable");
  const { data: dept, error: e1 } = await db.from("department_tiers").select("tier").eq("department", bransje).maybeSingle();
  if (e1 || !dept) throw new Error("the prices could not be read");
  const { data, error } = await db
    .from("price_list")
    .select("package,price_nok")
    .eq("tier", (dept as { tier: number }).tier)
    .eq("days", days)
    .eq("active", true);
  if (error) throw new Error("the prices could not be read");
  const rows = (data ?? []) as { package: string; price_nok: number | string }[];
  const of = (k: string) => {
    const row = rows.find((r) => r.package === k);
    return row ? Number(row.price_nok) : null;
  };
  return {
    country,
    bransje,
    days,
    currency: "NOK",
    vat: "excluded",
    prices: { Basis: of("basis"), Synlig: of("synlig"), Maks: of("maks") },
    form,
    note: "The price is for one advert for the whole period. The firm chooses the package and orders in the form.",
  };
}

const NUMBER = /^AM-\d{6}$/;
const MAX = 20;
const osloDay = (at: string | null) => (at ? new Date(at).toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" }) : null);

export async function advertStatus(args: Json, caller: Caller) {
  const db = jobbos();
  if (!db) throw new Error("unavailable");
  const number = String(args.number ?? "").trim();
  if (number && !NUMBER.test(number)) throw new Error("number must look like AM-123456");
  let q = db
    .from("adverts")
    .select("id,public_id,status,title:content->>title,live_from,live_until", { count: "exact" })
    .eq("firm_id", caller.firmId)
    .eq("content_format", "firm-advert-v2")
    .order("created_at", { ascending: false })
    .limit(MAX);
  // The panel's rule: only the firm's admin sees what colleagues wrote.
  if (!caller.admin) q = q.eq("created_by", caller.accountId);
  if (number) q = q.eq("public_id", number);
  const { data, error, count } = await q;
  if (error) throw new Error("the adverts could not be read");
  const rows = (data ?? []) as unknown as { id: string; public_id: string | null; status: string; title: string | null; live_from: string | null; live_until: string | null }[];
  if (number && !rows.length) throw new Error(`no advert ${number} for this firm`);

  // An advert sent as "Vi rekrutterer for dere" stays a draft row; it is a request to us.
  const recruit = new Set<string>();
  if (rows.length) {
    const { data: reqs, error: e2 } = await db.from("recruit_requests").select("advert_id").in("advert_id", rows.map((r) => r.id));
    if (e2) throw new Error("the adverts could not be read");
    for (const r of (reqs ?? []) as { advert_id: string }[]) recruit.add(r.advert_id);
  }

  // Counted per day in Oslo time; today and the six days before it.
  const since = osloDay(new Date(Date.now() - 6 * 86400_000).toISOString()) ?? "";
  // One read per advert: together their days could pass the row limit of one answer.
  const adverts = await Promise.all(
    rows.map(async (r) => {
      const stats = await db.from("advert_stats_daily").select("day,views,apply_clicks").eq("advert_id", r.id);
      if (stats.error) throw new Error("the figures could not be read");
      const days = (stats.data ?? []) as { day: string; views: number; apply_clicks: number }[];
      const sum = (list: typeof days) => ({
        views: list.reduce((n, d) => n + (Number(d.views) || 0), 0),
        applyClicks: list.reduce((n, d) => n + (Number(d.apply_clicks) || 0), 0),
      });
      return {
        number: r.public_id,
        title: r.title ?? "",
        status: r.status === "draft" && recruit.has(r.id) ? "sent_as_recruitment_request" : r.status,
        liveFrom: osloDay(r.live_from),
        liveUntil: osloDay(r.live_until),
        ...sum(days),
        last7Days: sum(days.filter((d) => d.day >= since)),
      };
    }),
  );
  const total = count ?? adverts.length;
  return {
    adverts,
    total,
    note:
      "Views are the times the advert page was opened; apply clicks are the times someone pressed the button to apply." +
      (total > adverts.length ? ` Only the newest ${adverts.length} of ${total} are listed; ask for an older one by its number.` : ""),
  };
}
