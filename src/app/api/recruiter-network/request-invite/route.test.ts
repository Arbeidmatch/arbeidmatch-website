import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  rows: vi.fn(),
  insert: vi.fn(),
  send: vi.fn(),
  limited: vi.fn(),
  testAddress: vi.fn(),
}));

vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdminClient: mocks.admin }));
vi.mock("@/lib/requestProtection", async (original) => ({
  ...(await original<typeof import("@/lib/requestProtection")>()),
  isRateLimited: mocks.limited,
}));
vi.mock("@/lib/createSmtpTransporter", () => ({
  createSmtpTransporter: () => ({ sendMail: vi.fn() }),
  sendMailWithRetry: (_t: unknown, options: unknown) => mocks.send(options),
  signedInMailHeaders: () => ({ from: "ArbeidMatch <sender@example.invalid>" }),
}));
vi.mock("@/app/api/candidate-join-network/joinRules", () => ({ isReservedTestAddress: mocks.testAddress }));

import { POST } from "./route";

const valid = {
  full_name: "Test Person",
  email: " Recruiter@Example.invalid ",
  motivation: "A test motivation that is long enough to pass the check.",
  gdpr_consent: true,
};

function request(body: unknown) {
  return new NextRequest("https://www.arbeidmatch.no/api/recruiter-network/request-invite", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** The supabase chain the route uses: select().eq().in() and insert().select().single(). */
function fakeDb() {
  return {
    from: () => ({
      select: () => ({ eq: () => ({ in: () => Promise.resolve(mocks.rows()) }) }),
      insert: (row: Record<string, unknown>) => ({
        select: () => ({ single: () => Promise.resolve(mocks.insert(row)) }),
      }),
    }),
  };
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function mailedToken(): string {
  const options = mocks.send.mock.calls[0][0] as { text: string };
  const m = /token=([A-Za-z0-9_%-]+)/.exec(options.text);
  if (!m) throw new Error("no token in the letter");
  return decodeURIComponent(m[1]);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.limited.mockReturnValue(false);
  mocks.testAddress.mockReturnValue(false);
  mocks.admin.mockReturnValue(fakeDb());
  mocks.rows.mockReturnValue({ data: [], error: null });
  mocks.insert.mockReturnValue({ data: { id: "req-1" }, error: null });
  mocks.send.mockResolvedValue({});
});

describe("request-invite stores an unconfirmed request and mails one confirm link", () => {
  it("inserts 'unconfirmed' with a hashed token and sends exactly one mail", async () => {
    const res = await POST(request(valid));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    expect(mocks.insert).toHaveBeenCalledTimes(1);
    const row = mocks.insert.mock.calls[0][0] as Record<string, unknown>;
    expect(row.status).toBe("unconfirmed");
    expect(row.email).toBe("recruiter@example.invalid");
    expect(typeof row.confirm_token_hash).toBe("string");
    const expires = new Date(String(row.confirm_expires_at)).getTime() - Date.now();
    expect(expires).toBeGreaterThan(47 * 3600 * 1000);
    expect(expires).toBeLessThanOrEqual(48 * 3600 * 1000);

    expect(mocks.send).toHaveBeenCalledTimes(1);
    const mail = mocks.send.mock.calls[0][0] as { to: string; html: string };
    expect(mail.to).toBe("recruiter@example.invalid");
    const token = mailedToken();
    expect(row.confirm_token_hash).not.toBe(token);
    expect(sha256(token)).toBe(row.confirm_token_hash);
    expect(JSON.stringify(row)).not.toContain(token);
    expect(mail.html).toContain(`/recruiter-network/confirm?token=${token}`);
  });

  it("sends nothing again for an unconfirmed request younger than 24 hours", async () => {
    mocks.rows.mockReturnValue({
      data: [{ id: "req-0", status: "unconfirmed", created_at: new Date(Date.now() - 3600 * 1000).toISOString() }],
      error: null,
    });
    const res = await POST(request(valid));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("starts again after an unconfirmed request older than 24 hours", async () => {
    mocks.rows.mockReturnValue({
      data: [{ id: "req-0", status: "unconfirmed", created_at: new Date(Date.now() - 25 * 3600 * 1000).toISOString() }],
      error: null,
    });
    await POST(request(valid));
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it.each(["confirmed", "invited"])("sends nothing for an address already %s", async (status) => {
    mocks.rows.mockReturnValue({
      data: [{ id: "req-0", status, created_at: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString() }],
      error: null,
    });
    const res = await POST(request(valid));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("answers the three cases with the same status and body", async () => {
    const answers: string[] = [];
    for (const data of [
      [],
      [{ id: "a", status: "unconfirmed", created_at: new Date().toISOString() }],
      [{ id: "b", status: "confirmed", created_at: new Date().toISOString() }],
    ]) {
      mocks.rows.mockReturnValue({ data, error: null });
      const res = await POST(request(valid));
      answers.push(`${res.status} ${await res.text()}`);
    }
    expect(answers).toHaveLength(3);
    expect(new Set(answers).size).toBe(1);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it("still answers ok when the mail fails, logging only the request id", async () => {
    mocks.send.mockRejectedValue(new Error("smtp down"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(request(valid));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const logged = spy.mock.calls.map((c) => c.map(String).join(" ")).join("\n");
    expect(logged).toContain("req-1");
    expect(logged).not.toContain("example.invalid");
    expect(logged).not.toContain("Test Person");
    spy.mockRestore();
  });

  it("mails nothing to a reserved test address", async () => {
    mocks.testAddress.mockReturnValue(true);
    const res = await POST(request(valid));
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("keeps the 500 on a database error", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.insert.mockReturnValue({ data: null, error: { message: "boom" } });
    expect((await POST(request(valid))).status).toBe(500);
    mocks.rows.mockReturnValue({ data: null, error: { message: "boom" } });
    expect((await POST(request(valid))).status).toBe(500);
    expect(mocks.send).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("keeps the input checks", async () => {
    expect((await POST(request({ ...valid, full_name: "" }))).status).toBe(400);
    expect((await POST(request({ ...valid, email: "nope" }))).status).toBe(400);
    expect((await POST(request({ ...valid, motivation: "short" }))).status).toBe(400);
    expect((await POST(request({ ...valid, gdpr_consent: false }))).status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
