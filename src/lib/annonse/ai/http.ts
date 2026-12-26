import { NextResponse } from "next/server";

/** Answers for assistants: JSON, never cached, open to any origin (no cookie is ever read on these paths). */
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

export function aiJson(body: unknown, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...CORS, ...headers } });
}

export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

export function metadata(origin: string) {
  return {
    resource: {
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      resource_name: "ArbeidMatch",
    },
    server: {
      issuer: origin,
      authorization_endpoint: `${origin}/mcp/authorize`,
      token_endpoint: `${origin}/mcp/token`,
      registration_endpoint: `${origin}/mcp/register`,
      revocation_endpoint: `${origin}/mcp/revoke`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      revocation_endpoint_auth_methods_supported: ["none"],
      // Refresh tokens are issued; ChatGPT reads offline_access here to keep the connection.
      scopes_supported: ["adverts", "insight", "requests", "offline_access"],
      client_id_metadata_document_supported: true,
    },
  };
}
