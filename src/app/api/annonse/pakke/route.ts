import { NextRequest } from "next/server";

import { jobbos, sessionFirm } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { firmBundleOfficeLetter } from "@/lib/emails/letters";
import { createSmtpTransporter } from "@/lib/createSmtpTransporter";
import { logApiError } from "@/lib/secureLogger";

export const dynamic = "force-dynamic";

/**
 * "Ja, kjøp" on Annonsepakker: an admin of the signed-in firm buys 5 or 10
 * adverts for a Bransje, at the price it saw (that Bransje's tier). The database prices it again, keeps the bundle
 * and tells the owner (outbox); the office gets a letter to invoice it, except
 * for a test firm.
 */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-pakke", 10, 15 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  let body: { size?: unknown; seenPrice?: unknown; bransje?: unknown };
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  }
  const size = Number(body.size);
  const seen = Number(body.seenPrice);
  const bransje = typeof body.bransje === "string" ? body.bransje.trim() : "";
  if (![5, 10].includes(size) || !Number.isFinite(seen) || seen <= 0 || !bransje || bransje.length > 80) {
    return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  }
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
  const db = jobbos();
  if (!db) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });

  const r = await db.rpc("buy_advert_bundle", { p_account: me.accountId, p_size: size, p_seen_price_nok: seen, p_bransje: bransje });
  if (r.error) {
    const m = String(r.error.message ?? "");
    if (/price changed/.test(m)) return noStoreJson({ ok: false, error: "price_changed" }, { status: 409 });
    if (/only an admin/.test(m)) return noStoreJson({ ok: false, error: "not_admin" }, { status: 403 });
    if (/blocked/.test(m)) return noStoreJson({ ok: false, error: "firm_blocked" }, { status: 403 });
    if (/unknown bransje/.test(m)) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
    logApiError("annonse-pakke", r.error);
    return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  }
  const b = (Array.isArray(r.data) ? r.data[0] : r.data) as { size: number; total_nok: number | string; subtotal_nok: number | string; valid_until: string };

  try {
    const org = me.view.orgSel[1] ?? "";
    const { data: testFirm } = await db.from("test_org_numbers").select("org_number").eq("org_number", org).maybeSingle();
    const transporter = testFirm ? null : createSmtpTransporter();
    if (transporter) {
      const letter = firmBundleOfficeLetter({
        firm: me.view.orgSel[0] ?? "",
        orgNumber: org,
        size: b.size,
        bransje,
        subtotal: Number(b.subtotal_nok),
        total: Number(b.total_nok),
        validUntil: b.valid_until,
      });
      await transporter.sendMail({ from: '"ArbeidMatch" <no-reply@arbeidmatch.no>', to: "post@arbeidmatch.no", subject: letter.subject, html: letter.html });
    }
  } catch (mailError) {
    logApiError("annonse-pakke/office", mailError);
  }
  return noStoreJson({ ok: true, size: b.size, validUntil: b.valid_until });
}
