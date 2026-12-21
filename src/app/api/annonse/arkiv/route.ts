import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";

import { claimDraft, jobbos, sessionFirm, sha256 } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";

export const dynamic = "force-dynamic";

const fail = (status: number) => noStoreJson({ ok: false }, { status });
const numberPattern = /^AM-\d{6}$/;
const pageSize = 20;

// Only reusable job details. The stored industry is a pricing category, not
// the form's occupation codes. Dates, contact, media and order fields start fresh.
function template(content: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  for (const key of ["title", "type", "extent", "pct", "count", "headline", "tasks", "who", "offer", "about", "sector"]) {
    const value = content[key];
    if (typeof value === "string" || typeof value === "number") result[key] = value;
  }
  for (const key of ["places", "wdays", "whours", "arr", "ben", "wlang", "req", "lic", "certs"]) {
    const value = content[key];
    if (Array.isArray(value) && value.every((s) => typeof s === "string")) result[key] = value;
  }
  return result;
}

async function archive(request: NextRequest, create: boolean) {
  const rate = getRateLimitResult(request, "annonse-arkiv", 100, 600000);
  if (rate.limited) return fail(429);
  const me = await sessionFirm(request);
  if (!me) return fail(401);
  const db = jobbos();
  if (!db) return fail(503);
  const member = await db.from("firm_members").select("role").eq("firm_id", me.firmId).eq("account_id", me.accountId).maybeSingle();
  if (member.error) return fail(502);
  const role = (member.data as { role?: string } | null)?.role;
  if (!role) return fail(403);
  const params = request.nextUrl.searchParams;
  const draft = !create && params.has("utkast");
  const id = params.get(draft ? "utkast" : "mal");
  const list = !create && !draft;
  // Same access rule as account_may_send, scoped to the current firm.
  let query = db.from("adverts")
    .select(list ? "public_id,live_until,title:content->>title" : "public_id,content")
    .eq("firm_id", me.firmId).eq("content_format", "firm-advert-v2")
    .in("status", draft ? ["draft"] : ["expired", "archived"]);
  if (role !== "admin") query = query.eq("created_by", me.accountId);
  if (list) {
    const offset = Number(params.get("offset") ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) return fail(400);
    const rows = await query.order("live_until", { ascending: false, nullsFirst: false })
      .order("public_id").range(offset, offset + pageSize);
    if (rows.error) return fail(502);
    const adverts = rows.data ?? [];
    return noStoreJson({ ok: true, adverts: adverts.slice(0, pageSize), more: adverts.length > pageSize });
  }
  if (!id || !numberPattern.test(id)) return fail(400);
  const { data, error } = await query.eq("public_id", id).maybeSingle();
  if (error) return fail(502);
  const row = data as unknown as { content?: Record<string, unknown> } | null;
  if (!row?.content) return fail(404);
  const content = template(row.content);
  if (draft) return row.content.archiveDraft === true ? noStoreJson({ ok: true, content }) : fail(404);
  const hash = sha256(randomBytes(32).toString("hex"));
  const saved = await db.rpc("save_advert_draft", {
    p_id: null, p_token_hash: hash, p_country: ["no", "se", "dk"].includes(me.view.country) ? me.view.country : "no",
    p_step: 1, p_content: { ...content, archiveDraft: true },
  });
  const fresh = (Array.isArray(saved.data) ? saved.data[0] : saved.data) as { id?: string } | null;
  if (saved.error || !fresh?.id) return fail(502);
  const number = await claimDraft(me.accountId, me.firmId, { id: fresh.id, hash });
  if (!number || number === id || !numberPattern.test(number)) return fail(502);
  return noStoreJson({ ok: true, number });
}

export function GET(request: NextRequest) {
  return archive(request, false);
}

export function POST(request: NextRequest) {
  if (request.headers.get("x-annonse-action") !== "copy" || request.headers.get("sec-fetch-site") === "cross-site") return fail(403);
  return archive(request, true);
}
