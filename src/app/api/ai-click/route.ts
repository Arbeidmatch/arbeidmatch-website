import { NextRequest, NextResponse } from "next/server";

import { isAssistantKey } from "@/lib/ai-agencies/launch";
import { atsRelay } from "@/lib/atsRelay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * ORDER 1310: the agency step's assistant counter and the list of assistants
 * the weekly check found broken.
 *
 * POST: one anonymous count per press, the assistant and the language only.
 * No visitor id, no cookie, nothing kept in the browser; RecOS adds it to that
 * assistant's count for the day. Always 204: a count never stands in a
 * visitor's way.
 *
 * GET: { hidden: [...] }, the assistants the weekly check could not open with
 * our text, which the front page leaves out. Cached at the edge for an hour.
 */
export async function POST(request: NextRequest) {
  try {
    const raw = (await request.text().catch(() => "")).slice(0, 512);
    let body: { assistant?: unknown; lang?: unknown } | null = null;
    try {
      body = raw ? (JSON.parse(raw) as { assistant?: unknown; lang?: unknown }) : null;
    } catch {
      body = null;
    }
    const isBot = /bot|crawl|spider|slurp|headless|lighthouse/i.test(request.headers.get("user-agent") ?? "");
    if (!isBot && body && isAssistantKey(body.assistant) && (body.lang === "no" || body.lang === "en")) {
      await atsRelay("ai_assistant_click", { assistant: body.assistant, lang: body.lang }, 4_000);
    }
  } catch {
    /* never surfaced */
  }
  return new NextResponse(null, { status: 204 });
}

export async function GET() {
  const res = await atsRelay<{ hidden?: unknown }>("ai_assistants_hidden", {}, 4_000);
  const hidden = Array.isArray(res?.hidden) ? res.hidden.filter(isAssistantKey) : [];
  return NextResponse.json(
    { hidden },
    // A failed read is cached only briefly, so a slow RecOS never decides the list for long.
    { headers: { "Cache-Control": res ? "public, s-maxage=3600, stale-while-revalidate=86400" : "public, s-maxage=300" } },
  );
}
