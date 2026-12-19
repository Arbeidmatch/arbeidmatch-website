import { NextRequest } from "next/server";

import { jobbos } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";

export const dynamic = "force-dynamic";

/**
 * The live price list of the advert form: package x days for each price tier
 * (jobbos.price_list), and the tier of each Bransje (jobbos.department_tiers).
 * NOK, excluding VAT. The order is priced again from the database when it is sent.
 */
export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-priser", 120, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false }, { status: 429 });
  const db = jobbos();
  if (!db) return noStoreJson({ ok: false }, { status: 503 });
  const [prices, tiers] = await Promise.all([
    db.from("price_list").select("package,tier,days,price_nok"),
    db.from("department_tiers").select("department,tier"),
  ]);
  if (prices.error || tiers.error) return noStoreJson({ ok: false }, { status: 502 });
  const table: Record<number, Record<string, Record<number, number>>> = {};
  for (const r of (prices.data ?? []) as { package: string; tier: number; days: number; price_nok: number | string }[]) {
    ((table[r.tier] ??= {})[r.package] ??= {})[r.days] = Number(r.price_nok);
  }
  const depts: Record<string, number> = {};
  for (const r of (tiers.data ?? []) as { department: string; tier: number }[]) depts[r.department] = r.tier;
  return noStoreJson({ ok: true, prices: table, depts });
}
