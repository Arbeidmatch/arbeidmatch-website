import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  file: vi.fn(), mail: vi.fn(), incident: vi.fn(), test: false,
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
    rpc: async () => ({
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
