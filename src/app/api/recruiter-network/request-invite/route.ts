import { NextRequest, NextResponse } from "next/server";

import { isReservedTestAddress } from "@/app/api/candidate-join-network/joinRules";
import { createSmtpTransporter, sendMailWithRetry, signedInMailHeaders } from "@/lib/createSmtpTransporter";
import { recruiterRequestConfirmLetter } from "@/lib/emails/letters";
import {
  CONFIRM_LINK_TTL_MS,
  RESEND_PAUSE_MS,
  hashConfirmToken,
  newConfirmToken,
  recruiterConfirmUrl,
} from "@/lib/recruiterInviteConfirm";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";
import { hasHoneypotValue, isRateLimited } from "@/lib/requestProtection";

/**
 * "Request invitation" on /recruiter-network (ORDER 1039). A request counts only
 * once the person has confirmed that the address is theirs: this route stores it
 * as 'unconfirmed' and mails one link; /api/recruiter-network/confirm turns it
 * into a request.
 *
 * Every accepted form answers the same `{ ok: true }`, whether a letter went out,
 * the address was already confirmed or a letter went out less than a day ago,
 * so the form never tells a visitor what is known about an address.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = (await req.json()) as Record<string, unknown>;
    if (hasHoneypotValue(rawBody)) {
      return NextResponse.json({ ok: true });
    }
    if (isRateLimited(req, "recruiter-invite-request", 6, 15 * 60 * 1000)) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }

    const full_name = typeof rawBody.full_name === "string" ? rawBody.full_name.trim() : "";
    const email = typeof rawBody.email === "string" ? rawBody.email.trim() : "";
    const motivation = typeof rawBody.motivation === "string" ? rawBody.motivation.trim() : "";
    const experience_summary =
      typeof rawBody.experience_summary === "string" ? rawBody.experience_summary.trim() : "";

    if (!full_name || full_name.length < 2) {
      return NextResponse.json({ error: "invalid_name" }, { status: 400 });
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "invalid_email" }, { status: 400 });
    }
    if (!motivation || motivation.length < 30) {
      return NextResponse.json({ error: "motivation_too_short" }, { status: 400 });
    }

    const gdpr =
      rawBody.gdpr_consent === true ||
      rawBody.gdpr_consent === "true" ||
      (typeof rawBody.gdpr_consent === "string" && rawBody.gdpr_consent === "on");
    if (!gdpr) {
      return NextResponse.json({ error: "gdpr_required" }, { status: 400 });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "";
    const ua = req.headers.get("user-agent") || "";

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return NextResponse.json({ error: "server_error" }, { status: 503 });
    }

    const address = email.toLowerCase();

    const { data: known, error: readError } = await supabase
      .from("recruiter_invite_requests")
      .select("id, status, created_at")
      .eq("email", address)
      .in("status", ["confirmed", "invited", "unconfirmed"]);
    if (readError) {
      console.error("[recruiter-invite-request] DB error:", readError.message);
      return NextResponse.json({ error: "db_error" }, { status: 500 });
    }

    const rows = (known ?? []) as { id: string; status: string; created_at: string | null }[];
    // Already a request: nothing new is stored and nothing is sent.
    if (rows.some((r) => r.status === "confirmed" || r.status === "invited")) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }
    // A link went out less than a day ago: it still works, no second letter.
    const pauseFrom = Date.now() - RESEND_PAUSE_MS;
    if (
      rows.some(
        (r) => r.status === "unconfirmed" && r.created_at != null && new Date(r.created_at).getTime() > pauseFrom,
      )
    ) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    const token = newConfirmToken();
    const { data: inserted, error } = await supabase
      .from("recruiter_invite_requests")
      .insert({
        full_name,
        email: address,
        motivation,
        experience_summary: experience_summary || null,
        ip_address: ip || null,
        user_agent: ua || null,
        status: "unconfirmed",
        confirm_token_hash: hashConfirmToken(token),
        confirm_expires_at: new Date(Date.now() + CONFIRM_LINK_TTL_MS).toISOString(),
      })
      .select("id")
      .single();

    if (error) {
      console.error("[recruiter-invite-request] DB error:", error.message);
      return NextResponse.json({ error: "db_error" }, { status: 500 });
    }

    const requestId = (inserted as { id?: string } | null)?.id ?? "unknown";
    await mailConfirmLink(address, token, requestId);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("[recruiter-invite-request] Error:", err);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}

/** One letter to the typed address. A failure is logged by request id only and never changes the answer. */
async function mailConfirmLink(to: string, token: string, requestId: string): Promise<void> {
  // A live check's TEST address (.invalid, .test ...): nothing is mailed about a test.
  if (isReservedTestAddress(to)) return;
  const transporter = createSmtpTransporter();
  if (!transporter) {
    console.error(`[recruiter-invite-request] confirm mail not sent (no transport) for request ${requestId}`);
    return;
  }
  const confirmUrl = recruiterConfirmUrl(token);
  const letter = recruiterRequestConfirmLetter({ to, confirmUrl });
  try {
    await sendMailWithRetry(transporter, {
      ...signedInMailHeaders(),
      to,
      subject: letter.subject,
      text:
        "Someone asked to join the ArbeidMatch recruiter network with this e-mail address.\n\n" +
        `Confirm my e-mail: ${confirmUrl}\n\n` +
        "If this was not you, ignore this mail; nothing more will be sent.",
      html: letter.html,
    });
  } catch {
    console.error(`[recruiter-invite-request] confirm mail failed for request ${requestId}`);
  }
}
