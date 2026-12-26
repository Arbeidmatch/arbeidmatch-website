import type { NextRequest } from "next/server";

import { getRateLimitResult } from "@/lib/apiSecurity";
import { aiJson, preflight } from "@/lib/annonse/ai/http";
import { bearer, siteOrigin, touchGrant } from "@/lib/annonse/ai/oauth";
import { REMOVED_TOOLS, TOOLS } from "@/lib/annonse/ai/tools";

export const dynamic = "force-dynamic";

const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const MAX_BODY = 256 * 1024;

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

/** What the assistant is told, by what this firm's yes covers. */
const instructionsFor = (scopes: readonly string[]) =>
  [
    ADVERTS,
    scopes.includes("insight") && INSIGHT,
    scopes.includes("requests") && REQUESTS,
    "You never publish, send or buy anything: a person at the firm does.",
  ]
    .filter(Boolean)
    .join(" ");
const INSIGHT =
  "Prices: quote only what get_ad_price answers, never from memory or a web page. For how the firm's own adverts are doing, use get_advert_status.";
const REQUESTS =
  "If the firm wants ArbeidMatch to recruit for it, ask what it needs, show the request, and call save_request_draft only after they say yes; never put a name, e-mail or phone number in it. A person at the firm opens the link, reads it and sends it.";
const ADVERTS =
  "ArbeidMatch: write a draft job advert for the connected firm. Ask which country the job is in, read get_rules for it and get_form_questions, " +
  "interview the person one question at a time with ready answers to choose from, use find_occupation and find_place, run check_advert, show the draft, and call save_draft only after they say yes. " +
  "save_draft never publishes, sends or spends: the draft appears in the firm's open form and the firm sends it itself.";

/**
 * arbeidmatch.no/mcp: the firm's own assistant writes drafts and reads prices
 * and the firm's own advert figures here, as far as the firm's yes goes (Model Context Protocol, Streamable HTTP, JSON answers). Every call needs the
 * firm's access token; without one the assistant is pointed to the sign-in.
 */
export async function POST(request: NextRequest) {
  const origin = siteOrigin(request);
  const rate = getRateLimitResult(request, "mcp", 300, 10 * 60 * 1000);
  if (rate.limited) return aiJson({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Too many requests" } }, 429);
  const caller = await bearer(request);
  if (!caller) {
    return aiJson({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Sign in to ArbeidMatch first" } }, 401, {
      "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
    });
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY) return aiJson({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request too large" } }, 413);
  let body: Rpc | Rpc[];
  try {
    body = JSON.parse(raw) as Rpc | Rpc[];
  } catch {
    return aiJson({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  await touchGrant(caller.grantId);

  const one = async (m: Rpc): Promise<Record<string, unknown> | null> => {
    const id = m.id ?? null;
    const isNote = m.id === undefined;
    const ok = (result: unknown) => (isNote ? null : { jsonrpc: "2.0", id, result });
    const fail = (code: number, message: string) => (isNote ? null : { jsonrpc: "2.0", id, error: { code, message } });
    if (!m || m.jsonrpc !== "2.0" || typeof m.method !== "string") return fail(-32600, "Invalid request");
    switch (m.method) {
      case "initialize": {
        const asked = String(m.params?.protocolVersion ?? "");
        return ok({
          protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "arbeidmatch", title: "ArbeidMatch", version: "1.0.0" },
          instructions: instructionsFor(caller.scopes),
        });
      }
      case "ping":
        return ok({});
      case "tools/list":
        return ok({ tools: TOOLS.filter((t) => caller.scopes.includes(t.scope)).map(({ run: _run, scope: _scope, ...t }) => t) });
      case "tools/call": {
        const name = String(m.params?.name ?? "");
        // Taken away in ORDER 1275 and still refused by name.
        if (REMOVED_TOOLS.includes(name)) return fail(-32602, `Not allowed: ${name}. This connection has no such tool.`);
        const tool = TOOLS.find((t) => t.name === name);
        if (!tool) return fail(-32602, `Unknown tool: ${name}`);
        if (!caller.scopes.includes(tool.scope)) {
          return ok({
            content: [{ type: "text", text: `The firm has not allowed ${name} yet. Ask the firm to connect this assistant to ArbeidMatch again and press "Tillat"; then it works.` }],
            isError: true,
          });
        }
        const args = m.params?.arguments && typeof m.params.arguments === "object" ? (m.params.arguments as Record<string, unknown>) : {};
        try {
          const result = await tool.run(args, caller, origin);
          return ok({ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result, isError: false });
        } catch (e) {
          return ok({ content: [{ type: "text", text: e instanceof Error ? e.message : "Something went wrong" }], isError: true });
        }
      }
      default:
        if (m.method.startsWith("notifications/")) return null;
        return fail(-32601, `Method not found: ${m.method}`);
    }
  };

  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map(one))).filter(Boolean);
    return out.length ? aiJson(out) : aiJson(null, 202);
  }
  const out = await one(body);
  return out ? aiJson(out) : new Response(null, { status: 202, headers: { "Access-Control-Allow-Origin": "*" } });
}

/** No server-sent stream: every answer comes back on the POST. */
export function GET() {
  return aiJson({ error: "Use POST" }, 405, { Allow: "POST, OPTIONS" });
}
export const DELETE = GET;
export const OPTIONS = preflight;
