import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

const m = vi.hoisted(() => ({ offersError: null as null | { message: string } }));
vi.mock("@/lib/apiSecurity", () => ({
  getRateLimitResult: () => ({ limited: false }),
  noStoreJson: (data: unknown, options?: ResponseInit) => Response.json(data, options),
}));
vi.mock("@/lib/secureLogger", () => ({ logApiError: () => {} }));
vi.mock("@/lib/annonse/firmAccount", () => ({
  sessionFirm: () => ({ firmId: "firm", accountId: "user", view: { country: "no" } }),
  jobbos: () => ({
    rpc: async (name: string) => {
      if (name === "bundle_overview") {
        return { data: [{ tier: 2, synlig30_nok: "4400", price5_nok: "17600", price10_nok: "30800", left_count: 3, valid_until: "2027-12-22", is_admin: true }], error: null };
      }
      if (name === "firm_panel_adverts") return { data: [], error: null };
      if (name === "bundle_offers") {
        return m.offersError
          ? { data: null, error: m.offersError }
          : { data: [
              { bransje: "Bygg og anlegg", tier: 3, price5_nok: "21120", price10_nok: "36960", is_default: true },
              { bransje: "Renhold og avfall", tier: 1, price5_nok: "14080", price10_nok: "24640", is_default: false },
            ], error: null };
      }
      throw new Error(name);
    },
  }),
}));

const get = () => GET(new NextRequest("https://example.test/api/annonse/panel"));
beforeEach(() => { m.offersError = null; });

describe("firm panel bundles", () => {
  it("returns the bundle offers per Bransje beside the existing fields", async () => {
    const r = await (await get()).json();
    expect(r.bundles).toEqual({
      tier: 2, synlig30: 4400, price5: 17600, price10: 30800, left: 3, validUntil: "2027-12-22", admin: true,
      offers: [
        { bransje: "Bygg og anlegg", tier: 3, price5: 21120, price10: 36960, isDefault: true },
        { bransje: "Renhold og avfall", tier: 1, price5: 14080, price10: 24640, isDefault: false },
      ],
    });
  });
  it("still shows the panel without offers when they cannot be read", async () => {
    m.offersError = { message: "function does not exist" };
    const res = await get();
    expect(res.status).toBe(200);
    expect((await res.json()).bundles.offers).toEqual([]);
  });
});
