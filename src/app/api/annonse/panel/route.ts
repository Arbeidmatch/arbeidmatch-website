import { NextRequest } from "next/server";

import { jobbos, sessionFirm } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";

export const dynamic = "force-dynamic";

type Overview = { tier: number; synlig30_nok: number | string; price5_nok: number | string; price10_nok: number | string; left_count: number; valid_until: string | null; is_admin: boolean };

/**
 * The firm's panel (Min side, Annonser): the firm, its adverts and its advert
 * bundles (prices at the firm's tier, the adverts left and until when). Only for
 * the account the session cookie signs in.
 */
export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-panel", 120, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
  const db = jobbos();
  if (!db) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });
  const [ov, ads] = await Promise.all([
    db.rpc("bundle_overview", { p_account: me.accountId }),
    db.rpc("firm_panel_adverts", { p_account: me.accountId }),
  ]);
  if (ov.error || ads.error) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  const o = ((ov.data ?? []) as Overview[])[0];
  // "Vi rekrutterer for dere" is a request to us, not an advert of its own: it is named so.
  const list = (ads.data ?? []) as { public_id: string }[];
  const recruit = new Set<string>();
  const copies = new Set<string>();
  if (list.length) {
    const { data: rows } = await db.from("adverts").select("id, public_id, copy:content->>archiveDraft").eq("firm_id", me.firmId).in("public_id", list.map((a) => a.public_id));
    for (const row of (rows ?? []) as { public_id: string; copy?: string }[]) {
      if (row.copy === "true") copies.add(row.public_id);
    }
    const byId = new Map(((rows ?? []) as { id: string; public_id: string }[]).map((r) => [r.id, r.public_id]));
    if (byId.size) {
      const { data: reqs } = await db.from("recruit_requests").select("advert_id").in("advert_id", [...byId.keys()]);
      for (const r of (reqs ?? []) as { advert_id: string }[]) {
        const pid = byId.get(r.advert_id);
        if (pid) recruit.add(pid);
      }
    }
  }
  return noStoreJson({
    ok: true,
    firm: me.view,
    bundles: o
      ? {
          tier: o.tier,
          synlig30: Number(o.synlig30_nok),
          price5: Number(o.price5_nok),
          price10: Number(o.price10_nok),
          left: o.left_count,
          validUntil: o.valid_until,
          admin: o.is_admin,
        }
      : null,
    adverts: list.map((a) => (recruit.has(a.public_id) ? { ...a, package: "rek", days: null, status: "recruit" } : copies.has(a.public_id) ? { ...a, reusableDraft: true } : a)),
  });
}
