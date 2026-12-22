import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * ORDER 1275: a connected assistant writes this firm's draft and nothing else.
 * /mcp lists six tools, refuses the four removed ones by name, and save_draft
 * writes only for the firm of the token.
 */
const db = vi.hoisted(() => ({ calls: [] as { op: string; table?: string; args?: unknown; filters: [string, unknown][] }[], row: null as unknown }));

vi.mock("@/lib/apiSecurity", () => ({ getRateLimitResult: () => ({ limited: false }) }));
vi.mock("@/lib/annonse/ai/oauth", () => ({
  bearer: async (r: Request) => (r.headers.get("authorization") ? { grantId: "g1", accountId: "acc-1", firmId: "firm-1", clientId: "amc_x" } : null),
  siteOrigin: () => "https://www.arbeidmatch.no",
  touchGrant: async () => {},
}));
vi.mock("@/lib/annonse/firmAccount", () => ({
  sha256: (v: string) => `h(${v.length})`,
  jobbos: () => ({
    from(table: string) {
      const call = { op: "from", table, args: undefined as unknown, filters: [] as [string, unknown][] };
      db.calls.push(call);
      const q = {
        select() { return q; },
        eq(k: string, v: unknown) { call.filters.push([k, v]); return q; },
        update(v: unknown) { call.op = "update"; call.args = v; return q; },
        maybeSingle: async () => ({ data: db.row, error: null }),
        then: (res: (v: unknown) => void) => res({ error: null }),
      };
      return q;
    },
    rpc: async (name: string, args: unknown) => {
      db.calls.push({ op: `rpc:${name}`, args, filters: [] });
      return name === "save_advert_draft" ? { data: { id: "d1" }, error: null } : { data: { public_id: "AM-000001" }, error: null };
    },
  }),
}));

import { POST } from "./route";

const call = (body: unknown, token = true) =>
  POST(new NextRequest("https://www.arbeidmatch.no/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${"a".repeat(64)}` } : {}) },
    body: JSON.stringify(body),
  }));

describe("/mcp: the assistant writes this firm's draft, nothing else", () => {
  beforeEach(() => { db.calls = []; db.row = null; });

  it("lists exactly six tools", async () => {
    const r = await (await call({ jsonrpc: "2.0", id: 1, method: "tools/list" })).json();
    expect(r.result.tools.map((t: { name: string }) => t.name)).toEqual(["get_rules", "find_occupation", "find_place", "get_form_questions", "check_advert", "save_draft"]);
  });

  it.each(["get_firm", "find_firm_in_register", "get_advert_stats", "get_bundle"])("refuses the removed tool %s and reads nothing", async (name) => {
    const r = await (await call({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name, arguments: {} } })).json();
    expect(r.error.code).toBe(-32602);
    expect(r.error.message).toMatch(/Not allowed/);
    expect(db.calls).toEqual([]);
  });

  it("refuses everything without a token", async () => {
    expect((await call({ jsonrpc: "2.0", id: 3, method: "tools/list" }, false)).status).toBe(401);
  });

  it("save_draft claims a new draft for the token's firm, never another", async () => {
    const r = await (await call({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "save_draft", arguments: { advert: { title: "Tømrer" }, firm_id: "firm-2", firmId: "firm-2" } } })).json();
    expect(r.result.isError).toBe(false);
    expect(r.result.structuredContent).toMatchObject({ saved: true, published: false, number: "AM-000001" });
    const claim = db.calls.find((c) => c.op === "rpc:claim_advert_draft_for");
    expect(claim?.args).toMatchObject({ p_account: "acc-1", p_firm: "firm-1" });
  });

  it("save_draft updates a numbered draft only through the token's firm", async () => {
    db.row = { id: "row-1", content: {}, status: "draft" };
    const r = await (await call({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "save_draft", arguments: { advert: { title: "Tømrer" }, number: "AM-123456" } } })).json();
    expect(r.result.isError).toBe(false);
    const read = db.calls.find((c) => c.op === "from" && c.table === "adverts");
    expect(read?.filters).toContainEqual(["firm_id", "firm-1"]);
  });
});
