import { NextRequest, NextResponse } from "next/server";

import { atsRelay } from "@/lib/atsRelay";
import { hashConfirmToken, isWellFormedConfirmToken } from "@/lib/recruiterInviteConfirm";
import { isRateLimited } from "@/lib/requestProtection";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";

/**
 * The button on /recruiter-network/confirm (ORDER 1039). Only a POST confirms:
 * a mail scanner opening the link with a GET reaches the page, never this.
 *
 * One guarded UPDATE turns an unconfirmed, unexpired request with this token
 * into a confirmed one and clears the hash, so the link works exactly once.
 * Expired, used, unknown and malformed tokens all get the same refusal.
 */
const REFUSED = { ok: false, error: "link_expired" } as const;

export async function POST(req: NextRequest) {
  if (isRateLimited(req, "recruiter-invite-confirm", 10, 15 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  try {
    const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
    const token = body?.token;
    if (!isWellFormedConfirmToken(token)) {
      return NextResponse.json(REFUSED, { status: 410 });
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return NextResponse.json({ ok: false, error: "server_error" }, { status: 503 });
    }

    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("recruiter_invite_requests")
      .update({ status: "confirmed", confirmed_at: nowIso, confirm_token_hash: null, updated_at: nowIso })
      .eq("confirm_token_hash", hashConfirmToken(token))
      .eq("status", "unconfirmed")
      .gt("confirm_expires_at", nowIso)
      .select("id");

    if (error) {
      console.error("[recruiter-invite-confirm] DB error:", error.message);
      return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
    }

    const id = (data as { id: string }[] | null)?.[0]?.id;
    if (!id) {
      return NextResponse.json(REFUSED, { status: 410 });
    }

    // RecOS is told; its answer never decides the visitor's.
    await atsRelay("recruiter_request_confirmed", { request_id: id }).catch(() => null);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    console.error("[recruiter-invite-confirm] Error");
    return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
  }
}
