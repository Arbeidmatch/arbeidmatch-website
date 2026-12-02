import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ send: vi.fn(), notify: vi.fn(), limited: vi.fn(), fetch: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/featureFlags", () => ({ TALENT_NETWORK_FORM_ENABLED: true }));
vi.mock("@/lib/createSmtpTransporter", () => ({
  createSmtpTransporter: () => ({}),
  sendMailWithRetry: mocks.send,
  signedInMailHeaders: () => ({ from: "x", replyTo: "y" }),
}));
vi.mock("@/lib/errorNotifier", () => ({ notifyError: mocks.notify }));
vi.mock("@/lib/requestProtection", async (original) => ({ ...(await original<typeof import("@/lib/requestProtection")>()), isRateLimited: mocks.limited }));
vi.mock("@/lib/emailSubscription", () => ({ unsubscribeUrlFor: async () => "https://example.invalid/unsub" }));
// The fixtures use .invalid addresses; only the TEST account's domain is treated as a test here.
vi.mock("./joinRules", async (original) => ({
  ...(await original<typeof import("./joinRules")>()),
  isReservedTestAddress: (email: string) => email.endsWith("@test.arbeidmatch.invalid"),
}));
import { POST } from "./route";
import { fieldCode, forgetPauses } from "./joinRules";
import { GATE_CONSENT_TEXT_VERSION } from "@/lib/candidateGate";

const TOKEN = "g1.11111111-2222-4333-8444-555555555555.1795000000.abc";
const valid = {
  email: "kari@example.invalid",
  citizenship: "eu_eea",
  date_of_birth: "1990-05-01",
  consent: true,
  consent_text_version: GATE_CONSENT_TEXT_VERSION,
  source: "job:tile-layer-oslo",
};
const request = (body: unknown, cookie?: string) =>
  new NextRequest("https://www.arbeidmatch.no/api/candidate-join-network", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
const refused = Object.assign(new Error("550 5.1.1 Invalid recipient"), { responseCode: 550, command: "RCPT TO" });
// A fresh answer per call: a body is read once.
const recosAnswers = (status: number, body: unknown) => mocks.fetch.mockImplementation(async () => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ATS_PORTAL_SECRET", "fixture-secret");
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.limited.mockReturnValue(false);
  forgetPauses();
  mocks.send.mockResolvedValue({});
  recosAnswers(200, { token: TOKEN, expires_at: "2026-11-27T00:00:00Z" });
});

describe("the one entry gate (ORDER 396)", () => {
  it("asks RecOS for a token with the answers and the source, with the portal secret", async () => {
    await POST(request(valid));
    const [url, init] = mocks.fetch.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/public\/candidate-gate$/);
    expect(init.headers["x-arbeidmatch-website-secret"]).toBe("fixture-secret");
    expect(JSON.parse(init.body)).toEqual({
      email: "kari@example.invalid",
      citizenship: "eu_eea",
      date_of_birth: "1990-05-01",
      consent: true,
      consent_text_version: GATE_CONSENT_TEXT_VERSION,
      source: "job:tile-layer-oslo",
    });
  });

  it("puts the token in the letter's link to the RecOS register page", async () => {
    await POST(request(valid));
    const letter = mocks.send.mock.calls.find((c) => c[1].to === "kari@example.invalid")?.[1];
    expect(letter.text).toContain(`https://www.arbeidmatch.no/candidate-login?gate=${encodeURIComponent(TOKEN)}`);
    expect(letter.html).toContain("gate=");
  });

  it("falls back to the general advert the visitor came by", async () => {
    await POST(request({ ...valid, source: undefined }, "am_ga=0b6c1f0e-1d7a-4c55-9a43-7f2a6f9f1e11.facebook"));
    expect(JSON.parse(mocks.fetch.mock.calls[0][1].body).source).toBe("ga:0b6c1f0e-1d7a-4c55-9a43-7f2a6f9f1e11.facebook");
  });

  it("refuses under 18 before asking anybody, and sends nothing", async () => {
    const response = await POST(request({ ...valid, date_of_birth: `${new Date().getFullYear() - 16}-01-01` }));
    expect(response.status).toBe(403);
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("refuses without the consent, and an old page's body", async () => {
    expect((await POST(request({ ...valid, consent: false }))).status).toBe(400);
    expect((await POST(request({ email: "kari@example.invalid", gdpr_consent: true, eu_eea_citizenship_confirmed: true }))).status).toBe(400);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("passes on RecOS's refusal of the citizenship answer, and sends nothing", async () => {
    recosAnswers(403, { error: "citizenship_not_accepted" });
    const response = await POST(request({ ...valid, citizenship: "work_permit" }));
    expect(response.status).toBe(403);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("sends no letter without a token, and tells #errors", async () => {
    recosAnswers(503, { error: "unavailable" });
    expect((await POST(request(valid))).status).toBe(503);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });
});

describe("candidate-join-network keeps the lead", () => {
  it("writes the cv@ notice before the visitor's letter", async () => {
    const response = await POST(request(valid));
    expect(await response.json()).toEqual({ success: true });
    expect(mocks.send.mock.calls.map((c) => c[1].to)).toEqual(["cv@arbeidmatch.no", "kari@example.invalid"]);
  });

  it("keeps the lead and asks the visitor to check the address when it is refused", async () => {
    mocks.send.mockResolvedValueOnce({}).mockRejectedValueOnce(refused);
    const response = await POST(request(valid));
    expect(response.status).toBe(422);
    expect((await response.json()).code).toBe("address_refused");
    expect(mocks.send.mock.calls[0][1].to).toBe("cv@arbeidmatch.no");
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("still sends the visitor's letter when our own notice fails, and tells #errors", async () => {
    mocks.send.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce({});
    const response = await POST(request(valid));
    expect(await response.json()).toEqual({ success: true });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });

  // ORDER 672, F4: "Check your e-mail" only when the visitor's letter was accepted for sending.
  it("says the letter could not be sent when only our own notice went, and lets the visitor try again at once", async () => {
    mocks.send.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("timeout"));
    const response = await POST(request(valid));
    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("letter_failed");
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    mocks.send.mockResolvedValue({});
    expect(await (await POST(request(valid))).json()).toEqual({ success: true });
  });

  it("fails when neither letter could be sent", async () => {
    mocks.send.mockRejectedValue(new Error("down"));
    const response = await POST(request(valid));
    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("letter_failed");
  });

  it("drops a filled honeypot without sending anything", async () => {
    const response = await POST(request({ ...valid, website: "http://spam.invalid" }));
    expect(await response.json()).toEqual({ success: true });
    expect(mocks.send).not.toHaveBeenCalled();
  });
});

describe("candidate entry says what happened (ORDER 672)", () => {
  it("a proven address gets the token back, no letter to the visitor, the cv@ notice as always (F1)", async () => {
    recosAnswers(200, { token: TOKEN, expires_at: "2026-11-27T00:00:00Z", proven: true });
    const response = await POST(request({ ...valid, ticket: "1795000000000.proof" }));
    expect(await response.json()).toEqual({ success: true, proven: true, gate: TOKEN });
    expect(JSON.parse(mocks.fetch.mock.calls[0][1].body).ticket).toBe("1795000000000.proof");
    expect(mocks.send.mock.calls.map((c) => c[1].to)).toEqual(["cv@arbeidmatch.no"]);
  });

  it("renews an expired link for the same address, and continues at once when it is proven (F1)", async () => {
    recosAnswers(200, { token: TOKEN, expires_at: "2026-12-09T00:00:00Z", proven: true });
    const response = await POST(request({ action: "renew", email: "kari@example.invalid", gate: "g1.old", ticket: "1795000000000.proof" }));
    expect(await response.json()).toEqual({ success: true, proven: true, gate: TOKEN });
    expect(JSON.parse(mocks.fetch.mock.calls[0][1].body)).toEqual({ action: "renew", email: "kari@example.invalid", gate: "g1.old", ticket: "1795000000000.proof" });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("a link that cannot be renewed is said, without an alarm", async () => {
    recosAnswers(409, { error: "gate_not_renewable" });
    const response = await POST(request({ action: "renew", email: "kari@example.invalid", gate: "g1.old" }));
    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe("gate_not_renewable");
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("a wrong answer names its field and raises no alarm (F6)", async () => {
    for (const [body, code] of [
      [{ ...valid, email: "not-an-address" }, "invalid_email"],
      [{ ...valid, citizenship: "maybe" }, "invalid_citizenship"],
      [{ ...valid, date_of_birth: "01.05.1990" }, "invalid_birth_date"],
      [{ ...valid, consent: false }, "consent_required"],
      [{ ...valid, consent_text_version: "old" }, "page_old"],
    ] as const) {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
      expect((await response.json()).code).toBe(code);
    }
    for (const error of ["invalid_email", "invalid_birth_date", "invalid_citizenship", "consent_required"]) {
      recosAnswers(400, { error });
      expect((await (await POST(request(valid))).json()).code).toBe(error);
    }
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("says the citizenship rule as it is: EU/EEA or a Norwegian work permit (F6)", async () => {
    recosAnswers(403, { error: "citizenship_not_accepted" });
    const body = await (await POST(request(valid))).json();
    expect(body.code).toBe("citizenship");
    expect(body.error).toMatch(/work permit/);
  });

  it("passes RecOS's limit on with its wait (F3)", async () => {
    recosAnswers(429, { error: "too_many_requests", retry_after_sec: 3600 });
    const response = await POST(request(valid));
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ code: "too_many_requests", retry_after_sec: 3600 });
  });

  it("eight people on one network, eight addresses, are all accepted (F3)", async () => {
    for (let i = 0; i < 8; i += 1) {
      const response = await POST(request({ ...valid, email: `crew${i}@example.invalid` }));
      expect(await response.json()).toEqual({ success: true });
    }
  });

  it("one request a minute per address, counted only once a letter went out (F3)", async () => {
    expect((await POST(request(valid))).status).toBe(200);
    const again = await POST(request(valid));
    expect(again.status).toBe(429);
    expect(await again.json()).toMatchObject({ code: "too_soon" });
  });

  it("the letter's link carries the apply page and the language (F8)", async () => {
    await POST(request({ ...valid, next: "/candidate/apply/tile-layer-oslo", lang: "no" }));
    const letter = mocks.send.mock.calls.find((c) => c[1].to === "kari@example.invalid")?.[1];
    expect(letter.text).toContain(`https://www.arbeidmatch.no/candidate-login?gate=${encodeURIComponent(TOKEN)}&next=%2Fcandidate%2Fapply%2Ftile-layer-oslo&lang=no`);
  });

  it("mails nothing about a TEST address, not even our own notice", async () => {
    recosAnswers(200, { token: TOKEN, expires_at: "2026-11-27T00:00:00Z", proven: true });
    const response = await POST(request({ ...valid, email: "o672.run@test.arbeidmatch.invalid", ticket: "1795000000000.proof" }));
    expect(await response.json()).toEqual({ success: true, proven: true, gate: TOKEN });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("knows the reserved test domains", async () => {
    const real = await vi.importActual<typeof import("./joinRules")>("./joinRules");
    expect(real.isReservedTestAddress("o672@test.arbeidmatch.invalid")).toBe(true);
    expect(real.isReservedTestAddress("someone@site.test")).toBe(true);
    expect(real.isReservedTestAddress("kari@arbeidmatch.no")).toBe(false);
  });

  it("reads the field from the schema's complaint", () => {
    expect(fieldCode([{ path: ["email"] }])).toBe("invalid_email");
    expect(fieldCode([])).toBe("page_old");
  });
});
