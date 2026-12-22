import type { NextRequest } from "next/server";

import { getRateLimitResult } from "@/lib/apiSecurity";
import { aiJson, preflight } from "@/lib/annonse/ai/http";
import { bearer, siteOrigin, touchGrant } from "@/lib/annonse/ai/oauth";
import { REMOVED_TOOLS, TOOLS } from "@/lib/annonse/ai/tools";

export const dynamic = "force-dynamic";

const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const MAX_BODY = 256 * 1024;

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const INSTRUCTIONS =
  "ArbeidMatch: write a draft job advert for the connected firm, nothing else. Ask which country the job is in, read get_rules for it and get_form_questions, " +
  "interview the person one question at a time with ready answers to choose from, use find_occupation and find_place, run check_advert, show the draft, and call save_draft only after they say yes. " +
  "save_draft never publishes, sends or spends: the draft appears in the firm's open form and the firm sends it itself.";

/**
 * arbeidmatch.no/mcp: the firm's own assistant writes a draft advert here
 * (Model Context Protocol, Streamable HTTP, JSON answers). Every call needs the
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
          instructions: INSTRUCTIONS,
        });
      }
      case "ping":
        return ok({});
      case "tools/list":
        return ok({ tools: TOOLS.map(({ run: _run, ...t }) => t) });
      case "tools/call": {
        const name = String(m.params?.name ?? "");
        // The assistant may write this firm's draft and nothing else (ORDER 1275).
        if (REMOVED_TOOLS.includes(name)) return fail(-32602, `Not allowed: ${name}. This connection only writes a draft advert for the firm.`);
        const tool = TOOLS.find((t) => t.name === name);
        if (!tool) return fail(-32602, `Unknown tool: ${name}`);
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
