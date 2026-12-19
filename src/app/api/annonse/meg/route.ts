import { NextRequest } from "next/server";

import { claimDraft, cleanDraft, jobbos, sessionFirm } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";

export const dynamic = "force-dynamic";

/** Whether the advert form's session cookie still signs a firm in, and the firm the form fills in. */
export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-meg", 120, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ signedIn: false }, { status: 429 });
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ signedIn: false });
  // The adverts left in the firm's bundles, for the package step's note.
  let bundlesLeft = 0;
  const db = jobbos();
  if (db) {
    const { data } = await db.rpc("firm_bundles_left", { p_firm: me.firmId });
    bundlesLeft = ((data ?? []) as { left_count: number }[]).reduce((n, b) => n + Number(b.left_count || 0), 0);
  }
  return noStoreJson({ signedIn: true, firm: me.view, bundlesLeft });
}

/** A signed-in firm starts a new advert: its draft becomes the firm's draft advert at once. */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-meg-claim", 30, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  let body: { draft?: unknown };
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  const draft = cleanDraft(body.draft);
  if (!draft) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
  const number = await claimDraft(me.accountId, me.firmId, draft);
  if (!number) return noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
  return noStoreJson({ ok: true, number, firm: me.view });
}
