import { NextRequest, NextResponse } from "next/server";

import { deviceKind } from "@/lib/analytics/device";
import { buildPageviewRow } from "@/lib/analytics/pageview";
import { atsRelay } from "@/lib/atsRelay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The first-party pageview beacon, same origin.
 *
 * The browser posts here instead of to ats.arbeidmatch.no (which refuses it:
 * the public never talks to the ATS host from a browser), and this route builds
 * the row by the same rules as the ATS sink and hands it to the ATS's
 * website-relay, server to server (ORDER 415: the site holds no ATS database key).
 * See src/lib/analytics/pageview.ts for why the row is built here.
 *
 * Always 204, whatever happens: analytics must never surface an error to a visitor.
 */
export async function POST(request: NextRequest) {
  try {
    // Sent as text/plain by the beacon, so parse the JSON from the raw body.
    const raw = await request.text().catch(() => "");
    let body: unknown = null;
    try {
      body = raw ? JSON.parse(raw.slice(0, 4096)) : null;
    } catch {
      body = null;
    }

    // ORDER 820: a Glimt visit's three counts, with no visitor hash and no job: nothing in it points at a person.
    if (body && typeof body === "object" && (body as { kind?: unknown }).kind === "glimt_visit") {
      const b = body as Record<string, unknown>;
      const n = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 10000 ? v : null);
      const counts = { jobs_seen: n(b.jobs_seen), cards_seen: n(b.cards_seen), stop_index: n(b.stop_index) };
      const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
      const ua = request.headers.get("user-agent") ?? "";
      const isBot = /bot|crawl|spider|slurp|headless|lighthouse/i.test(ua);
      if (host && counts.jobs_seen !== null && counts.cards_seen !== null && counts.stop_index !== null) {
        await atsRelay("glimt_visit", { host, is_bot: isBot, device: isBot ? null : deviceKind(ua), ...counts });
      }
      return new NextResponse(null, { status: 204 });
    }
    if (!body || typeof body !== "object" || (body as { consentVersion?: unknown }).consentVersion !== 2) {
      return new NextResponse(null, { status: 204 });
    }
    const row = buildPageviewRow({
      headers: {
        origin: request.headers.get("origin"),
        referer: request.headers.get("referer"),
        host: request.headers.get("host"),
        userAgent: request.headers.get("user-agent"),
        forwardedFor: request.headers.get("x-forwarded-for"),
        realIp: request.headers.get("x-real-ip"),
        country: request.headers.get("x-vercel-ip-country"),
        city: request.headers.get("x-vercel-ip-city"),
      },
      body,
    });
    if (row) {
      await atsRelay("pageview", { ...row, path: row.path.split(/[?#]/)[0].split("/").slice(0, 2).join("/") });
    }
  } catch {
    /* best-effort */
  }
  return new NextResponse(null, { status: 204 });
}
