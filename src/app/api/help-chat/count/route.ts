import { NextRequest, NextResponse } from "next/server";

import { getRateLimitResult } from "@/lib/apiSecurity";
import { atsRelay } from "@/lib/atsRelay";
import { helpChatOn, HELP_CHAT_TEST_COOKIE } from "@/lib/help-chat/switch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OUTCOMES = new Set(["matched", "not_matched", "off_topic"]);

/**
 * ORDER 1287, DO 8: the only thing the Help chat keeps beyond the visitor's tab is an anonymous count of
 * matched, not matched and off-topic answers per day. The question never comes here: only the outcome, the
 * job kind and the answer's language. Per-visitor rate limit; always 204, a count never surfaces an error.
 */
export async function POST(request: NextRequest) {
  try {
    if (!helpChatOn(request.cookies.get(HELP_CHAT_TEST_COOKIE)?.value)) return new NextResponse(null, { status: 204 });
    if (getRateLimitResult(request, "help-chat-count", 30, 5 * 60 * 1000).limited) return new NextResponse(null, { status: 204 });
    const raw = await request.text().catch(() => "");
    const body = (raw.length < 300 ? JSON.parse(raw || "null") : null) as { outcome?: unknown; kind?: unknown; lang?: unknown } | null;
    const outcome = typeof body?.outcome === "string" && OUTCOMES.has(body.outcome) ? body.outcome : null;
    if (!outcome) return new NextResponse(null, { status: 204 });
    const kind = body?.kind === "own" || body?.kind === "market" ? body.kind : null;
    const lang = typeof body?.lang === "string" && /^(en|no|ro|pl|lt)$/.test(body.lang) ? body.lang : null;
    const day = new Date().toISOString().slice(0, 10);
    // RecOS has no sink for this kind yet (FOUND in ORDER 1287): the call is refused there and nothing is kept.
    await atsRelay("help_chat_count", { day, outcome, job_kind: kind, lang });
  } catch {
    /* best-effort */
  }
  return new NextResponse(null, { status: 204 });
}
