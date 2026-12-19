import { createHash } from "node:crypto";

import { NextRequest } from "next/server";

import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

/** The database refuses more than 64 KiB of answers; pictures are never sent. */
const MAX_BODY_BYTES = 70 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET = /^[0-9a-f]{64}$/;
const COUNTRIES = new Set(["no", "se", "dk"]);

type DraftRow = { id: string; public_id: string };

/**
 * The advert a firm writes on arbeidmatch.no/annonse/ny before it has an
 * account (jobbos migration 017). The browser keeps a secret; the database
 * keeps only its sha256, the answers and the advert number AM-xxxxxx. No name,
 * e-mail or telephone is asked before the advert is written.
 */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-utkast", 120, 30 * 60 * 1000);
  if (rate.limited) {
    return noStoreJson({ ok: false }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return noStoreJson({ ok: false, error: "too_long" }, { status: 413 });

  let body: { id?: unknown; secret?: unknown; step?: unknown; country?: unknown; content?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  const id = body.id === null || body.id === undefined ? null : String(body.id);
  const secret = String(body.secret ?? "");
  const step = Number(body.step);
  const country = String(body.country ?? "no");
  const content = body.content;
  if (
    (id !== null && !UUID.test(id)) ||
    !SECRET.test(secret) ||
    !Number.isInteger(step) || step < 0 || step > 21 ||
    !COUNTRIES.has(country) ||
    !content || typeof content !== "object" || Array.isArray(content)
  ) {
    return noStoreJson({ ok: false }, { status: 400 });
  }

  const db = getSupabaseAdminClient();
  if (!db) return noStoreJson({ ok: false, error: "not_configured" }, { status: 503 });

  const tokenHash = createHash("sha256").update(secret).digest("hex");
  const { data, error } = await db.schema("jobbos").rpc("save_advert_draft", {
    p_id: id,
    p_token_hash: tokenHash,
    p_country: country,
    p_step: step,
    p_content: content,
  });
  if (error) {
    if (/draft not found/.test(error.message)) return noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
    if (/check constraint/.test(error.message)) return noStoreJson({ ok: false, error: "too_long" }, { status: 413 });
    console.error("annonse/utkast: save failed", error.message);
    return noStoreJson({ ok: false }, { status: 502 });
  }
  const row = (Array.isArray(data) ? data[0] : data) as DraftRow | null;
  if (!row?.id) return noStoreJson({ ok: false }, { status: 502 });
  return noStoreJson({ ok: true, id: row.id, number: row.public_id });
}
