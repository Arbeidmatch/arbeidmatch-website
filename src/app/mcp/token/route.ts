import type { NextRequest } from "next/server";

import { getRateLimitResult } from "@/lib/apiSecurity";
import { aiJson, preflight } from "@/lib/annonse/ai/http";
import { clientKey, exchangeCode, refreshTokens } from "@/lib/annonse/ai/oauth";

export const dynamic = "force-dynamic";

async function params(request: NextRequest): Promise<URLSearchParams> {
  const type = request.headers.get("content-type") ?? "";
  const raw = (await request.text()).slice(0, 8192);
  if (type.includes("application/json")) {
    try {
      const o = JSON.parse(raw) as Record<string, unknown>;
      return new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v ?? "")]));
    } catch {
      return new URLSearchParams();
    }
  }
  return new URLSearchParams(raw);
}

/** Codes for tokens, and refresh tokens for new ones (each used once). */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "mcp-token", 120, 10 * 60 * 1000);
  if (rate.limited) return aiJson({ error: "slow_down" }, 429);
  const p = await params(request);
  // A client named by its document's address is kept under the key authorize gave it.
  const clientId = clientKey(String(p.get("client_id") ?? ""));
  const grant = p.get("grant_type");
  const tokens =
    grant === "authorization_code"
      ? await exchangeCode({ code: String(p.get("code") ?? ""), verifier: String(p.get("code_verifier") ?? ""), clientId, redirectUri: String(p.get("redirect_uri") ?? "") })
      : grant === "refresh_token"
        ? await refreshTokens({ refresh: String(p.get("refresh_token") ?? ""), clientId })
        : undefined;
  if (tokens === undefined) return aiJson({ error: "unsupported_grant_type" }, 400);
  if (!tokens) return aiJson({ error: "invalid_grant" }, 400);
  return aiJson({ ...tokens, scope: "adverts" });
}
export const OPTIONS = preflight;
