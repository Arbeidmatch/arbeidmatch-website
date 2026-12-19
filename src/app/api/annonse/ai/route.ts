import { NextRequest } from "next/server";

import { approveRequest, denyRequest, firmGrants, pendingRequest, revokeGrant, siteOrigin } from "@/lib/annonse/ai/oauth";
import { jobbos, sessionFirm } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";

export const dynamic = "force-dynamic";

const NUMBER = /^AM-\d{6}$/;

/**
 * The firm's side of the assistant connection, with its session cookie:
 * the assistant's request waiting for its yes (?koble=), its connected
 * assistants (?grants=1), a draft the assistant saved (?utkast=AM-...) and
 * the newest draft since a moment (?siden=), for the form's waiting sheet.
 */
export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-ai", 240, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  const p = request.nextUrl.searchParams;
  // Which assistant asks (no firm data): the form shows it before the sign-in too.
  if (p.get("koble")) {
    const req = await pendingRequest(String(p.get("koble")));
    if (!req) return noStoreJson({ ok: false, error: "expired" }, { status: 404 });
    return noStoreJson({ ok: true, kind: req.kind, name: req.name });
  }
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
  const db = jobbos();
  if (!db) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });
  if (p.get("grants")) {
    const grants = await firmGrants(me.firmId);
    return noStoreJson({ ok: true, grants });
  }
  const nr = String(p.get("utkast") ?? "");
  if (nr) {
    if (!NUMBER.test(nr)) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
    const { data } = await db
      .from("adverts")
      .select("public_id,status,content")
      .eq("public_id", nr)
      .eq("firm_id", me.firmId)
      .eq("content_format", "firm-advert-v2")
      .maybeSingle();
    const row = data as { public_id: string; status: string; content: Record<string, unknown> } | null;
    if (!row || !["draft", "needs_fix"].includes(row.status)) return noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
    return noStoreJson({ ok: true, number: row.public_id, content: row.content });
  }
  const since = Date.parse(String(p.get("siden") ?? ""));
  if (Number.isFinite(since)) {
    const { data } = await db
      .from("adverts")
      .select("public_id,created_at,updated_at")
      .eq("firm_id", me.firmId)
      .eq("content_format", "firm-advert-v2")
      .eq("status", "draft")
      .gte("updated_at", new Date(since).toISOString())
      .order("updated_at", { ascending: false })
      .limit(1);
    const row = ((data ?? []) as { public_id: string | null }[])[0];
    return noStoreJson({ ok: true, number: row?.public_id ?? null });
  }
  return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
}

/** "Tillat" or "Avbryt" on the assistant's request, and "Koble fra". */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-ai-post", 30, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
  let body: { koble?: unknown; allow?: unknown; revoke?: unknown };
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  if (typeof body.revoke === "string") {
    const done = await revokeGrant(body.revoke, me.firmId);
    return done ? noStoreJson({ ok: true }) : noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
  }
  if (typeof body.koble === "string") {
    const redirect = body.allow === true ? await approveRequest(body.koble, me.accountId, me.firmId, siteOrigin(request)) : await denyRequest(body.koble);
    if (!redirect) return noStoreJson({ ok: false, error: "expired" }, { status: 404 });
    return noStoreJson({ ok: true, redirect });
  }
  return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
}
