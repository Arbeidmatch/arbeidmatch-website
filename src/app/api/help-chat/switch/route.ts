import { NextRequest, NextResponse } from "next/server";

import { HELP_CHAT_TEST_COOKIE, HELP_CHAT_TEST_SECONDS, secretMatches, testCookieValue } from "@/lib/help-chat/switch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * ORDER 1287, LIVE CHECK: "With the switch ON only for a TEST session". POST with the site's server secret
 * turns the Help chat on for this browser for two hours; DELETE turns it off again. Anybody else gets 404, so
 * the door does not say it exists.
 */
export async function POST(request: NextRequest) {
  if (!secretMatches(request.headers.get("x-website-email-secret"))) return new NextResponse(null, { status: 404 });
  const expires = Math.floor(Date.now() / 1000) + HELP_CHAT_TEST_SECONDS;
  const value = testCookieValue(expires);
  if (!value) return new NextResponse(null, { status: 404 });
  const res = NextResponse.json({ ok: true, until: new Date(expires * 1000).toISOString() });
  res.cookies.set(HELP_CHAT_TEST_COOKIE, value, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: HELP_CHAT_TEST_SECONDS });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(HELP_CHAT_TEST_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
