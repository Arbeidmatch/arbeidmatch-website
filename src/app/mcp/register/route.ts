import type { NextRequest } from "next/server";

import { getRateLimitResult } from "@/lib/apiSecurity";
import { aiJson, preflight } from "@/lib/annonse/ai/http";
import { registerClient } from "@/lib/annonse/ai/oauth";

export const dynamic = "force-dynamic";

/** An assistant registers itself (RFC 7591): a public client, PKCE only. */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "mcp-register", 20, 60 * 60 * 1000);
  if (rate.limited) return aiJson({ error: "slow_down" }, 429);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return aiJson({ error: "invalid_client_metadata" }, 400);
  }
  const r = await registerClient(body);
  if ("error" in r) return aiJson({ error: r.error }, r.error === "server_error" ? 503 : 400);
  return aiJson(
    {
      ...r,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    },
    201,
  );
}
export const OPTIONS = preflight;
