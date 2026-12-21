import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";

const m = vi.hoisted(() => ({
  signed: true, role: "member", firm: "firm", creator: "user", status: "expired",
  save: vi.fn(), claim: vi.fn(),
}));
vi.mock("@/lib/apiSecurity", () => ({
  getRateLimitResult: () => ({ limited: false }),
  noStoreJson: (data: unknown, options?: ResponseInit) => Response.json(data, options),
}));
vi.mock("@/lib/annonse/firmAccount", () => ({
  sessionFirm: () => m.signed ? { firmId: "firm", accountId: "user", view: { country: "no" } } : null,
  sha256: () => "hash", claimDraft: m.claim,
  jobbos: () => ({
    rpc: m.save,
    from(table: string) {
      const entry = { firm_id: m.firm, created_by: m.creator, status: m.status, public_id: "AM-100001", content_format: "firm-advert-v2",
        content: { title: "Maler", tasks: "Paint", places: ["Oslo"], terms: true, pk: "maks", days: 90, deadlineDate: "2026-11-01", views: 123, phone: "omit", applyMail: "omit", archiveDraft: true },
      };
      let match = true;
      return {
        select() { return this; },
        eq(key: keyof typeof entry, value: string) { if (table === "adverts") match &&= entry[key] === value; return this; },
        in(key: "status", allowed: string[]) { match &&= allowed.includes(entry[key]); return this; },
        order() { return this; },
        range() { return { data: match ? [{ public_id: entry.public_id }] : [] }; },
        maybeSingle() { return { data: table === "firm_members" ? { role: m.role } : match ? entry : null }; },
      };
    },
  }),
}));

const request = (query = "mal=AM-100001") =>
  new NextRequest("https://example.test/api/annonse/arkiv?" + query, { headers: { "x-annonse-action": "copy" } });
beforeEach(() => {
  Object.assign(m, { signed: true, role: "member", firm: "firm", creator: "user", status: "expired" });
  vi.clearAllMocks();
  m.save.mockResolvedValue({ data: [{ id: "fresh" }] });
  m.claim.mockResolvedValue("AM-100002");
});

describe("advert archive", () => {
  it.each(["expired", "archived"])("lists and copies %s into a new unsubmitted draft", async (status) => {
    m.status = status;
    expect((await (await GET(request(""))).json()).adverts).toHaveLength(1);
    expect(m.save).not.toHaveBeenCalled();
    expect(await (await POST(request())).json()).toEqual({ ok: true, number: "AM-100002" });
    expect(m.save).toHaveBeenCalledTimes(1);
    expect(m.save).toHaveBeenCalledWith("save_advert_draft", {
      p_id: null, p_token_hash: "hash", p_country: "no", p_step: 1,
      p_content: { title: "Maler", tasks: "Paint", places: ["Oslo"], archiveDraft: true },
    });
    expect(m.claim).toHaveBeenCalledWith("user", "firm", { id: "fresh", hash: "hash" });
  });
  it.each([{ firm: "other" }, { creator: "other" }, { status: "live" }, { status: "draft" }])("refuses %o", async (patch) => {
    Object.assign(m, patch);
    expect((await (await GET(request(""))).json()).adverts).toEqual([]);
    expect((await POST(request())).status).toBe(404);
    expect(m.save).not.toHaveBeenCalled();
  });
  it("only resumes an authorized copied draft", async () => {
    m.status = "draft";
    expect((await GET(request("utkast=AM-100001"))).status).toBe(200);
    m.firm = "other";
    expect((await GET(request("utkast=AM-100001"))).status).toBe(404);
    expect(m.save).not.toHaveBeenCalled();
  });
  it("rejects signed out and unmarked requests", async () => {
    m.signed = false;
    expect((await POST(request())).status).toBe(401);
    expect((await GET(request())).status).toBe(401);
    expect((await POST(new NextRequest("https://example.test/"))).status).toBe(403);
  });
  it("never returns the source number on a failed claim", async () => {
    m.claim.mockResolvedValue("AM-100001");
    expect((await POST(request())).status).toBe(502);
  });
});
