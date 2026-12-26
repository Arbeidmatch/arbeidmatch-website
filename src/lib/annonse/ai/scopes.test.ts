import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * ORDER 1334 on a small in-memory jobbos: a new yes widens the grant and the old
 * one stays, firm A never reads firm B, and the price is the one an order is
 * charged (jobbos.submit_firm_advert: the active row at the Bransje's tier).
 */
type Row = Record<string, unknown>;
const mem = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]>, firm: "A" as string | null }));

vi.mock("@/lib/apiSecurity", async () => {
  const { NextResponse } = await import("next/server");
  return { getRateLimitResult: () => ({ limited: false }), noStoreJson: (b: unknown, i?: ResponseInit) => NextResponse.json(b, i) };
});
vi.mock("@/lib/annonse/firmAccount", async () => {
  const { createHash } = await import("node:crypto");
  const from = (table: string) => {
    const rows = (mem.tables[table] ??= []);
    const tests: ((r: Row) => boolean)[] = [];
    let act: { patch?: Row; add?: Row[] } = {};
    const run = () => {
      if (act.add) {
        rows.push(...act.add);
        return act.add;
      }
      const hit = rows.filter((r) => tests.every((t) => t(r)));
      if (act.patch) for (const r of hit) Object.assign(r, act.patch);
      return hit;
    };
    const one = async () => ({ data: run()[0] ?? null, error: null });
    const q = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: string, v: unknown) => (tests.push((r) => r[k] === v), q),
      is: (k: string, v: unknown) => (tests.push((r) => (r[k] ?? null) === v), q),
      gt: (k: string, v: string) => (tests.push((r) => String(r[k]) > v), q),
      in: (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q),
      update: (p: Row) => ((act = { patch: p }), q),
      insert: (v: Row | Row[]) => {
        const add = [v].flat().map((r) => ({ id: `${table}-${rows.length + 1}`, public_id: `FO-00000${rows.length + 1}`, sent_at: null, expires_at: new Date(Date.now() + 86400_000 * 30).toISOString(), ...r }));
        act = { add };
        return q;
      },
      delete: () => q,
      single: one, maybeSingle: one,
      then: (res: (v: unknown) => void) => {
        const data = run();
        res({ data, error: null, count: data.length });
      },
    };
    return q;
  };
  return {
    sha256: (v: string) => createHash("sha256").update(v).digest("hex"),
    jobbos: () => ({ from }),
    sessionFirm: async () => (mem.firm ? { accountId: `acc-${mem.firm}`, firmId: mem.firm } : null),
  };
});

import { GET, POST } from "@/app/api/annonse/ai/foresporsel/route";

import { adPrice, advertStatus } from "./insight";
import { approveRequest, type Caller } from "./oauth";
import { hasContact, readRequest, saveRequestDraft } from "./requestDraft";

const ORIGIN = "https://www.arbeidmatch.no";
const caller = (firmId: string): Caller => ({ grantId: "g", accountId: `acc-${firmId}`, firmId, clientId: "amc_x", admin: true, scopes: ["adverts", "insight", "requests"] });
const TODAY = "2026-12-26";
const wish = { trade: "Bygg og anlegg", roles: [{ role: "tømrer", count: 2 }], start: "Om 2 uker", county: "Trøndelag", town: "Trondheim", payFrom: 260, payTo: 300 };

beforeEach(() => {
  mem.tables = {};
  mem.firm = "A";
});

describe("the firm's yes", () => {
  const REQ = "00000000-0000-4000-8000-000000000001";
  const pending = () => ({ id: REQ, client_id: "amc_x", redirect_uri: "https://claude.ai/cb", state: "s", challenge: "c", expires_at: new Date(Date.now() + 60_000).toISOString(), ai_clients: { name: "", kind: "claude" } });

  it("a new yes covers all three", async () => {
    mem.tables = { ai_requests: [pending()] };
    expect(await approveRequest(REQ, "acc-A", "A", ORIGIN)).toMatch(/code=/);
    expect(mem.tables.ai_grants).toHaveLength(1);
    expect(mem.tables.ai_grants[0].scopes).toEqual(["adverts", "insight", "requests"]);
  });

  it("saying yes again widens this firm's old grant, never another firm's", async () => {
    mem.tables = { ai_requests: [pending()], ai_grants: ["A", "B"].map((f) => ({ id: f, client_id: "amc_x", firm_id: f, account_id: `acc-${f}`, revoked_at: null, scopes: ["adverts"] })) };
    await approveRequest(REQ, "acc-A", "A", ORIGIN);
    expect(mem.tables.ai_grants.map((g) => (g.scopes as string[]).length)).toEqual([3, 1]);
  });
});

describe("a colleague at the same firm", () => {
  it("gets an own grant, never the admin's", async () => {
    const REQ = "00000000-0000-4000-8000-000000000002";
    mem.tables = {
      ai_requests: [{ id: REQ, client_id: "amc_x", redirect_uri: "https://claude.ai/cb", state: "s", challenge: "c", expires_at: new Date(Date.now() + 60_000).toISOString(), ai_clients: { name: "", kind: "claude" } }],
      ai_grants: [{ id: "boss", client_id: "amc_x", firm_id: "A", account_id: "acc-A", revoked_at: null, scopes: ["adverts"] }],
    };
    await approveRequest(REQ, "acc-two", "A", ORIGIN);
    expect(mem.tables.ai_grants.map((g) => [g.account_id, (g.scopes as string[]).length])).toEqual([["acc-A", 1], ["acc-two", 3]]);
  });

  it("reads only the adverts they wrote; a live one is live, dated in Oslo time", async () => {
    mem.tables = {
      adverts: ["acc-A", "acc-two"].map((who, i) => ({ id: `a${i}`, public_id: `AM-00000${i}`, firm_id: "A", created_by: who, content_format: "firm-advert-v2", status: "live", title: "T", live_from: "2026-06-30T22:30:00Z", live_until: null })),
      recruit_requests: [{ advert_id: "a1" }],
    };
    const r = await advertStatus({}, { ...caller("A"), accountId: "acc-two", admin: false });
    expect(r.adverts.map((a) => [a.number, a.status, a.liveFrom])).toEqual([["AM-000001", "live", "2026-07-01"]]);
  });
});

describe("get_ad_price", () => {
  beforeEach(() => {
    mem.tables = {
      department_tiers: [{ department: "Bygg og anlegg", tier: 3 }, { department: "Elektro", tier: 4 }],
      price_list: [
        ...[["basis", 5100], ["synlig", 7050], ["maks", 10000]].map(([k, p]) => ({ package: k, tier: 3, days: 30, price_nok: `${p}.00`, active: true })),
        { package: "basis", tier: 3, days: 30, price_nok: "1", active: false },
        { package: "basis", tier: 4, days: 30, price_nok: "5550", active: true },
      ].reverse(),
    };
  });

  it("answers the active rows at the Bransje's tier, by bransje or occupation", async () => {
    const want = { Basis: 5100, Synlig: 7050, Maks: 10000 };
    expect(await adPrice({ country: "no", bransje: "Bygg og anlegg", days: 30 }, caller("A"), ORIGIN)).toMatchObject({ prices: want, currency: "NOK", vat: "excluded", form: `${ORIGIN}/annonse/skriv` });
    expect(await adPrice({ country: "no", occupation: "7115", days: 30 }, caller("A"), ORIGIN)).toMatchObject({ prices: want });
  });

  it("says so for a country without a price, and never guesses a bransje or a period", async () => {
    expect(await adPrice({ country: "fi", bransje: "Elektro", days: 30 }, caller("A"), ORIGIN)).toMatchObject({ prices: null, note: expect.stringMatching(/no advert price/) });
    await expect(adPrice({ country: "no", bransje: "Romfart", days: 30 }, caller("A"), ORIGIN)).rejects.toThrow(/give a bransje/);
    await expect(adPrice({ country: "no", bransje: "Elektro", days: 31 }, caller("A"), ORIGIN)).rejects.toThrow(/15, 30, 60 or 90/);
  });
});

describe("get_advert_status", () => {
  const advert = (id: string, firm: string, status = "live") => ({ id, public_id: `AM-00000${id}`, firm_id: firm, content_format: "firm-advert-v2", status, title: `T${id}`, live_from: "2026-12-01T08:00:00Z", live_until: null });
  beforeEach(() => {
    const day = (n: number) => new Date(Date.now() - n * 86400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
    mem.tables = {
      adverts: [advert("1", "A"), advert("2", "A", "draft"), advert("3", "B"), advert("4", "A", "draft")],
      recruit_requests: [{ advert_id: "4" }],
      advert_stats_daily: [
        { advert_id: "1", day: day(0), views: 5, apply_clicks: 1 }, { advert_id: "1", day: day(6), views: 2, apply_clicks: 0 },
        { advert_id: "1", day: day(7), views: 10, apply_clicks: 3 }, { advert_id: "3", day: day(0), views: 99, apply_clicks: 9 },
      ],
    };
  });

  it("shows the firm's own adverts, drafts included, with totals and the last 7 days", async () => {
    const r = await advertStatus({}, caller("A"));
    expect(r.adverts.map((a) => [a.number, a.status])).toEqual([["AM-000001", "live"], ["AM-000002", "draft"], ["AM-000004", "sent_as_recruitment_request"]]);
    expect(r.adverts[0]).toMatchObject({ title: "T1", liveFrom: "2026-12-01", liveUntil: null, views: 17, applyClicks: 4, last7Days: { views: 7, applyClicks: 1 } });
    expect(JSON.stringify(r)).not.toContain("99");
  });

  it("firm A never reads firm B's advert by its number", async () => {
    await expect(advertStatus({ number: "AM-000003" }, caller("A"))).rejects.toThrow(/no advert AM-000003 for this firm/);
  });
});

describe("save_request_draft", () => {
  it("keeps the form's own choices", () => {
    expect(readRequest({ ...wish, roles: [...wish.roles, { role: "Glassmester", count: 1 }], start: "2027-02-01", benefits: ["Verktøy", "Kost"], language: "Norsk", description: "Rekkehus, lønn 260-300, oppstart 01.02.2027, kl. 07.00-15.00" }, TODAY)).toMatchObject({
      trade: "bygg", roles: ["Tømrer"], otherRole: "Glassmester", roleCounts: { Tømrer: 2, Glassmester: 1 }, when: "Velg dato", date: "2027-02-01", town: "Trondheim", payFrom: "260", payTo: "300", benefits: ["Verktøy", "Kost"],
    });
  });

  it.each([
    [{ trade: "Helse" }, /trade must be/], [{ roles: [{ role: "Tømrer", count: 0 }] }, /1 to 50/], [{ start: "2026-12-25" }, /start must be/], [{ start: "2027-02-31" }, /start must be/],
    [{ county: "Skåne" }, /county must be/], [{ town: "Oslo" }, /town must be/], [{ payFrom: 45000 }, /per hour/], [{ payTo: 200 }, /lower/],
    [{ benefits: ["Bolig uten trekk", "Bolig med trekk i lønn"] }, /exclude/], [{ benefits: ["Gratis bil"] }, /benefits must be/],
    [{ roles: [{ role: "Gartner", count: 1 }, { role: "Baker", count: 1 }] }, /only one role/], [{ roles: [{ role: "Tømrer", count: 1 }, { role: "tømrer", count: 1 }] }, /twice/],
  ])("refuses %j", (patch, why) => {
    expect(() => readRequest({ ...wish, ...patch }, TODAY)).toThrow(why);
  });

  it.each(["kari@example.invalid", "Ring 912 34 567", "tlf 91 23 45 67", "91234567", "+47 912 34 567", "0047 91234567", "070-123 45 67", "90 123 456", "9012 3456", "901 234 56", "4790123456"])("refuses the contact detail in %s", (s) => {
    expect(hasContact(s)).toBe(true);
    expect(() => readRequest({ ...wish, description: s }, TODAY)).toThrow(/No e-mail addresses or phone numbers/);
    expect(() => readRequest({ ...wish, roles: [{ role: s, count: 1 }] }, TODAY)).toThrow(/No e-mail/);
  });

  it.each(["kl 07 00 15 30", "fra 2027-02-01 til 2027-04-01", "20.04.2027", "260-300 kr"])("is not a phone number: %s", (s) => expect(hasContact(s)).toBe(false));

  it("saves for the token's firm, sends nothing, and only that firm opens it, until it is sent", async () => {
    const r = await saveRequestDraft({ ...wish, firm_id: "B" }, caller("A"), ORIGIN);
    expect(r).toMatchObject({ saved: true, sent: false, number: "FO-000001", open: `${ORIGIN}/?foresporsel=FO-000001`, missing: [] });
    expect(Object.keys(mem.tables)).toEqual(["ai_request_drafts"]);
    expect(mem.tables.ai_request_drafts[0].firm_id).toBe("A");
    mem.tables.firms = [{ id: "A", name: "A AS", org_number: "999999999", nace_code: "78.200" }, { id: "B", name: "B AS", org_number: "888888888" }];

    const get = () => GET(new NextRequest(`${ORIGIN}/api/annonse/ai/foresporsel?nr=FO-000001`));
    const sent = () => POST(new NextRequest(`${ORIGIN}/api/annonse/ai/foresporsel`, { method: "POST", body: JSON.stringify({ sent: "FO-000001" }) }));
    mem.firm = null;
    expect([(await get()).status, (await sent()).status]).toEqual([401, 401]);
    mem.firm = "B";
    expect([(await get()).status, (await sent()).status]).toEqual([404, 404]);
    mem.firm = "A";
    const mine = await get();
    expect(mine.status).toBe(200);
    expect(await mine.json()).toMatchObject({ company: { orgNumber: "999999999", industryCode: "78.200" }, content: { town: "Trondheim" } });
    expect((await sent()).status).toBe(200);
    expect([(await get()).status, (await sent()).status]).toEqual([404, 404]);
  });

  it("an expired draft no longer opens", async () => {
    await saveRequestDraft(wish, caller("A"), ORIGIN);
    mem.tables.ai_request_drafts[0].expires_at = new Date(Date.now() - 1000).toISOString();
    expect((await GET(new NextRequest(`${ORIGIN}/api/annonse/ai/foresporsel?nr=FO-000001`))).status).toBe(404);
  });
});
