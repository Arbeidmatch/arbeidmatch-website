import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  file: vi.fn(), mail: vi.fn(), incident: vi.fn(), rpc: vi.fn(), test: false,
}));
vi.mock("@/lib/annonse/recruitToRecos", () => ({ fileRecruitRequestInRecos: mocks.file }));
vi.mock("@/lib/apiSecurity", () => ({
  getRateLimitResult: () => ({ limited: false }),
  noStoreJson: (data: unknown, options?: ResponseInit) => Response.json(data, options),
}));
vi.mock("@/lib/secureLogger", () => ({ logApiError: vi.fn() }));
vi.mock("@/lib/errorNotifier", () => ({ notifyError: mocks.incident }));
vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdminClient: () => ({}) }));
vi.mock("@/lib/createSmtpTransporter", () => ({ createSmtpTransporter: () => ({ sendMail: mocks.mail }) }));
vi.mock("@/lib/emails/letters", () => ({ firmAdvertOfficeLetter: () => ({ subject: "TEST", html: "TEST" }) }));
vi.mock("@/lib/annonse/firmAccount", () => ({
  sessionAccount: async () => "member",
  cleanEmail: (v: unknown) => (typeof v === "string" && v.includes("@") ? v : null),
  jobbos: () => ({
    from(table: string) {
      const rows: Record<string, unknown> = {
        adverts: { firm_id: "firm", status: "draft", content_format: "firm-advert-v2" },
        firm_members: { role: "admin" },
        firms: { name: "Example", org_number: "000000001" },
        accounts: { email: "test@example.invalid" },
        test_org_numbers: mocks.test ? { org_number: "000000001" } : null,
      };
      return {
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: rows[table], error: null }),
      };
    },
    rpc: async (...args: unknown[]) => (mocks.rpc(...args), {
      data: { id: "request", firm_id: "firm", account_id: "member", department: "Elektro", content: { title: "Original" } },
    }),
  }),
}));

function submit() {
  return POST(new NextRequest("https://example.invalid/api/annonse/send", {
    method: "POST",
    body: JSON.stringify({ number: "AM-123456", pk: "rek", content: { title: "Retry" } }),
  }));
}

describe("recruitment through the advert form", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.test = false; });

  it("keeps an incomplete transfer retryable and only notifies on the first successful filing", async () => {
    mocks.file.mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ created: true }).mockResolvedValueOnce({ created: false });
    const failure = await submit();
    expect(failure.status).toBe(503);
    expect(await failure.json()).toEqual({ ok: false, error: "recruit_pending" });
    expect(mocks.incident).toHaveBeenCalledOnce();
    expect(mocks.mail).not.toHaveBeenCalled();
    expect((await submit()).status).toBe(200);
    expect(mocks.file).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({
      recruitRequestId: "request", content: { title: "Original" },
    }));
    expect((await submit()).status).toBe(200);
    expect(mocks.mail).toHaveBeenCalledOnce();
  });

  it("keeps a test firm out of the office and recruitment inboxes", async () => {
    mocks.test = true;
    expect((await submit()).status).toBe(200);
    expect(mocks.file).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });
});

describe("the package rules of 22.12.2026", () => {
  const send = (pk: string, content: Record<string, unknown>) => POST(new NextRequest("https://example.invalid/api/annonse/send", {
    method: "POST",
    body: JSON.stringify({ number: "AM-123456", pk, content: { title: "Tomrer", ...content }, consent: true, days: 30, seenPrice: 5100 }),
  }));

  it("keeps the link to the firm's own form for Synlig and Maks", async () => {
    const r = await send("basis", { apply: ["Ekstern lenke"], applyLink: "https://example.invalid/jobb" });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ ok: false, error: "link_needs_synlig" });
  });

  it("refuses an advert without a known way to apply", async () => {
    expect(await (await send("synlig", {})).json()).toEqual({ ok: false, error: "invalid" });
    expect(await (await send("synlig", { apply: ["Brevdue"] })).json()).toEqual({ ok: false, error: "invalid" });
  });

  // ORDER 1275: yes/no questions with every package, Basis 3, Synlig 6, Maks 10.
  const qs = (n: number) => Array.from({ length: n }, (_, i) => ({ k: `own:Spørsmål ${i + 1}?`, must: false }));
  it.each([["basis", 3], ["synlig", 6], ["maks", 10]] as const)("takes %s with %i questions and refuses one more", async (pk, n) => {
    const base = { apply: ["E-post"], applyMail: "jobb@example.invalid", pre: "Ja" };
    const over = await send(pk, { ...base, qs: qs(n + 1) });
    expect(over.status).toBe(400);
    expect(await over.json()).toEqual({ ok: false, error: "too_many_questions", limit: n });
    const ok = await send(pk, { ...base, qs: qs(n) });
    expect(ok.status).toBe(200);
    expect(mocks.rpc).toHaveBeenLastCalledWith("submit_firm_advert", expect.objectContaining({
      p_package: pk, p_content: expect.objectContaining({ pre: "Ja", qs: qs(n) }),
    }));
  });
});
