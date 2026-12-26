import { NextResponse, type NextRequest } from "next/server";

import { getRateLimitResult } from "@/lib/apiSecurity";
import { clientById, openRequest, redirectAllowed, siteOrigin } from "@/lib/annonse/ai/oauth";

export const dynamic = "force-dynamic";

function page(origin: string, text: string, status = 400) {
  return new NextResponse(`<!doctype html><meta charset="utf-8"><title>ArbeidMatch</title><p style="font-family:sans-serif;padding:24px">${text} <a href="${origin}/annonse/skriv">arbeidmatch.no</a></p>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * The assistant sends the firm here to say yes. The request is checked and
 * kept for ten minutes; the firm answers it on Min side, in the approved
 * page's "vil koble seg til ArbeidMatch" sheet.
 */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const rate = getRateLimitResult(request, "mcp-authorize", 30, 10 * 60 * 1000);
  if (rate.limited) return page(origin, "For mange forsøk. Prøv igjen senere.", 429);
  const p = request.nextUrl.searchParams;
  const client = await clientById(String(p.get("client_id") ?? ""));
  const redirectUri = String(p.get("redirect_uri") ?? "");
  // An unknown assistant or address is never redirected to (RFC 6749 4.1.2.1).
  if (!client || !redirectAllowed(client.redirect_uris, redirectUri)) return page(origin, "Assistenten er ukjent. Koble den til på nytt fra assistenten.");
  const back = (error: string) => {
    const u = new URL(redirectUri);
    u.searchParams.set("error", error);
    const state = p.get("state");
    if (state) u.searchParams.set("state", state);
    return NextResponse.redirect(u.toString(), 302);
  };
  if (p.get("response_type") !== "code") return back("unsupported_response_type");
  const challenge = String(p.get("code_challenge") ?? "");
  if (p.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return back("invalid_request");
  const state = p.get("state");
  if (state && state.length > 500) return back("invalid_request");
  const id = await openRequest({ clientId: client.client_id, redirectUri, state, challenge });
  if (!id) return back("server_error");
  return NextResponse.redirect(`${origin}/annonse/min-side?koble=${id}`, 302);
}
