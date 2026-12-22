import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const m = vi.hoisted(() => ({ signed: true, rpc: vi.fn(), send: vi.fn(), letter: vi.fn() }));
vi.mock("@/lib/apiSecurity", () => ({
  getRateLimitResult: () => ({ limited: false }),
  noStoreJson: (data: unknown, options?: ResponseInit) => Response.json(data, options),
}));
vi.mock("@/lib/secureLogger", () => ({ logApiError: () => {} }));
vi.mock("@/lib/createSmtpTransporter", () => ({ createSmtpTransporter: () => ({ sendMail: m.send }) }));
vi.mock("@/lib/emails/letters", () => ({ firmBundleOfficeLetter: (a: unknown) => (m.letter(a), { subject: "s", html: "h" }) }));
vi.mock("@/lib/annonse/firmAccount", () => ({
  sessionFirm: () => (m.signed ? { firmId: "firm", accountId: "user", view: { orgSel: ["Firma AS", "999999999"] } } : null),
  jobbos: () => ({
    rpc: m.rpc,
    from: () => ({ select() { return this; }, eq() { return this; }, maybeSingle: () => ({ data: null }) }),
  }),
}));

const buy = (body: unknown) =>
  POST(new NextRequest("https://example.test/api/annonse/pakke", { method: "POST", body: JSON.stringify(body) }));
const bundle = { size: 5, tier: 3, subtotal_nok: 14080, vat_nok: 3520, total_nok: 17600, valid_until: "2027-12-22" };

beforeEach(() => {
  m.signed = true;
  vi.clearAllMocks();
  m.rpc.mockResolvedValue({ data: [bundle], error: null });
});

describe("advert bundle purchase", () => {
  it("buys the bundle for the chosen Bransje at the price seen", async () => {
    const r = await buy({ size: 5, seenPrice: 14080, bransje: " Bygg og anlegg " });
    expect(await r.json()).toEqual({ ok: true, size: 5, validUntil: "2027-12-22" });
    expect(m.rpc).toHaveBeenCalledWith("buy_advert_bundle", {
      p_account: "user", p_size: 5, p_seen_price_nok: 14080, p_bransje: "Bygg og anlegg",
    });
    expect(m.letter).toHaveBeenCalledWith(expect.objectContaining({ bransje: "Bygg og anlegg", size: 5 }));
  });
  it.each([
    { size: 5, seenPrice: 14080 },
    { size: 5, seenPrice: 14080, bransje: "" },
    { size: 5, seenPrice: 14080, bransje: "   " },
    { size: 5, seenPrice: 14080, bransje: 7 },
    { size: 5, seenPrice: 14080, bransje: "x".repeat(81) },
    { size: 6, seenPrice: 14080, bransje: "Elektro" },
    { size: 10, seenPrice: 0, bransje: "Elektro" },
  ])("refuses %o before the database", async (body) => {
    const r = await buy(body);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ ok: false, error: "invalid" });
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it.each([
    ["unknown bransje: Helse og omsorg", 400, "invalid"],
    ["price changed", 409, "price_changed"],
    ["only an admin can buy", 403, "not_admin"],
    ["firm is blocked", 403, "firm_blocked"],
    ["something else", 502, "unavailable"],
  ])("maps the database error %s", async (message, status, error) => {
    m.rpc.mockResolvedValue({ data: null, error: { message } });
    const r = await buy({ size: 10, seenPrice: 24640, bransje: "Elektro" });
    expect(r.status).toBe(status);
    expect(await r.json()).toEqual({ ok: false, error });
    expect(m.send).not.toHaveBeenCalled();
  });
  it("refuses a signed-out request", async () => {
    m.signed = false;
    expect((await buy({ size: 5, seenPrice: 14080, bransje: "Elektro" })).status).toBe(401);
  });
});
