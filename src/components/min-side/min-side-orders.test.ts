import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { orderStateNo, ordersFrom, profileFrom, signerPayerFrom, visibleSections } from "@/lib/min-side/profile";

/**
 * ORDER 773: Min side shows the firm's orders (Bestillinger) with their
 * positions and a Confirm link while one waits, and who signs and who approves
 * payment under Firma and Faktura, editable by the client.
 */

const page = {
  me: { email: "kontakt@firma.invalid", contact_id: null },
  company: { name: "TEST Firma AS", org_number: "000000000", signer_payer: { signer: { name: "Kari Nordmann", email: "kari@firma.invalid" }, approver: null } },
  contacts: [],
  orders: [
    {
      created_at: "2026-12-07T06:00:00Z",
      confirm_url: "https://ats.arbeidmatch.no/request/order/o1.abc.def?lang=no",
      positions: [
        { number: 1, title: "Electricians", line: "Narvik", headcount: 3, confirmed_at: "2026-12-07T08:00:00Z", missing: false },
        { number: 2, title: "Plumbers", line: "Oslo", headcount: null, confirmed_at: null, missing: true },
      ],
    },
  ],
};

describe("Bestillinger", () => {
  it("reads the orders with their positions and keeps a Confirm link only to our own app", () => {
    const orders = ordersFrom([
      ...page.orders,
      { created_at: null, confirm_url: "https://evil.example/request/order/x", positions: [{ number: 1, title: "X", line: "", headcount: 1, confirmed_at: null }] },
      { created_at: null, positions: [] },
    ]);
    expect(orders).toHaveLength(2);
    expect(orders[0].confirm_url).toBe("https://ats.arbeidmatch.no/request/order/o1.abc.def?lang=no");
    expect(orders[1].confirm_url).toBeNull();
    expect(orders[0].positions[1]).toEqual({ number: 2, title: "Plumbers", line: "Oslo", headcount: null, confirmed_at: null, missing: true });
  });

  it("says where an order stands", () => {
    const [o] = ordersFrom(page.orders);
    expect(orderStateNo(o)).toBe("1 av 2 venter på bekreftelse");
    expect(orderStateNo({ ...o, positions: o.positions.map((p) => ({ ...p, confirmed_at: "2026-12-07T08:00:00Z" })) })).toBe("Bekreftet");
  });

  it("is listed only for a firm with orders, first in the list", () => {
    const p = profileFrom(page)!;
    expect(visibleSections(p)[0].key).toBe("bestillinger");
    expect(visibleSections({ ...p, orders: [] }).some((s) => s.key === "bestillinger")).toBe(false);
    expect(profileFrom({ ...page, orders: undefined })!.orders).toEqual([]);
  });
});

describe("signer and payer", () => {
  it("reads who signs and who approves payment; nothing from an older ATS", () => {
    expect(profileFrom(page)!.company.signer_payer).toEqual({ signer: { name: "Kari Nordmann", email: "kari@firma.invalid" }, approver: null });
    expect(signerPayerFrom(undefined)).toBeNull();
    expect(profileFrom({ ...page, company: { name: "TEST Firma AS" } })!.company.signer_payer).toBeNull();
  });

  it("the page saves both together and never sends them with the firm's fields; the proxy passes four bounded strings", () => {
    const firm = readFileSync(path.join(process.cwd(), "src/components/min-side/MinSideFirm.tsx"), "utf8");
    expect(firm).toContain('action: "signer_payer"');
    expect(firm).toContain("const { signer_payer: _signerPayer, ...fields } = c;");
    const route = readFileSync(path.join(process.cwd(), "src/app/api/min-side/[token]/route.ts"), "utf8");
    expect(route).toContain('if (action === "signer_payer")');
    expect(route).toContain("signer_name: field(raw.signer_name, 120)");
  });
});
