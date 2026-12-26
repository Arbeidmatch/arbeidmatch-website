import { NextRequest } from "next/server";

import { DRAFT_NUMBER } from "@/components/site/sheet/requestDraft";
import { jobbos, sessionFirm } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";

export const dynamic = "force-dynamic";

/**
 * The recruitment request the firm's assistant drafted (ORDER 1334), for the
 * request sheet: read by its number, only for the signed-in firm it was written
 * for, until it is sent or 30 days old. Any other firm gets not_found.
 */
export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-ai-foresporsel", 60, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  const nr = String(request.nextUrl.searchParams.get("nr") ?? "");
  if (!DRAFT_NUMBER.test(nr)) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
  const db = jobbos();
  if (!db) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });
  const { data, error } = await db
    .from("ai_request_drafts")
    .select("public_id,content")
    .eq("public_id", nr)
    .eq("firm_id", me.firmId)
    .is("sent_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  if (!data) return noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
  const row = data as { public_id: string; content: Record<string, unknown> };
  const { data: firm, error: firmError } = await db.from("firms").select("name,org_number,nace_code").eq("id", me.firmId).maybeSingle();
  if (firmError || !firm) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  const f = firm as { name: string; org_number: string; nace_code: string | null };
  return noStoreJson({
    ok: true,
    number: row.public_id,
    content: row.content,
    company: { name: f.name, orgNumber: f.org_number, ...(f.nace_code ? { industryCode: f.nace_code } : {}) },
  });
}

/** The person sent the request: the draft is marked and no longer opens. */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-ai-foresporsel-sent", 30, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  const me = await sessionFirm(request);
  if (!me) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { sent?: unknown } | null;
  const nr = String(body?.sent ?? "");
  if (!DRAFT_NUMBER.test(nr)) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  const db = jobbos();
  if (!db) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });
  const { data, error } = await db
    .from("ai_request_drafts")
    .update({ sent_at: new Date().toISOString() })
    .eq("public_id", nr)
    .eq("firm_id", me.firmId)
    .is("sent_at", null)
    .select("id");
  if (error) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  if (!(data ?? []).length) return noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
  return noStoreJson({ ok: true });
}
