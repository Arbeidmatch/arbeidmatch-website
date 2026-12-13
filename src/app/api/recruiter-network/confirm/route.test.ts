import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), relay: vi.fn(), limited: vi.fn() }));

vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdminClient: mocks.admin }));
vi.mock("@/lib/atsRelay", () => ({ atsRelay: mocks.relay }));
vi.mock("@/lib/requestProtection", async (original) => ({
  ...(await original<typeof import("@/lib/requestProtection")>()),
  isRateLimited: mocks.limited,
}));

import * as route from "./route";

const { POST } = route;

type Row = { id: string; status: string; confirm_token_hash: string | null; confirm_expires_at: string };

/** A one-table store answering the route's update().eq().eq().gt().select() the way Postgres would. */
function fakeDb(rows: Row[]) {
  return {
    from: () => ({
      update: (patch: Partial<Row>) => {
        const where: Array<(r: Row) => boolean> = [];
        const chain = {
          eq: (col: keyof Row, value: unknown) => {
            where.push((r) => r[col] === value);
            return chain;
          },
          gt: (col: keyof Row, value: string) => {
            where.push((r) => String(r[col]) > value);
            return chain;
          },
          select: () => {
            const hit = rows.filter((r) => where.every((w) => w(r)));
            for (const r of hit) Object.assign(r, patch);
            return Promise.resolve({ data: hit.map((r) => ({ id: r.id })), error: null });
          },
        };
        return chain;
      },
    }),
  };
}

const TOKEN = "A".repeat(43);
const hash = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");
const inHours = (h: number) => new Date(Date.now() + h * 3600 * 1000).toISOString();

function request(token: unknown) {
  return new NextRequest("https://www.arbeidmatch.no/api/recruiter-network/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
}

let rows: Row[];
beforeEach(() => {
  vi.resetAllMocks();
  mocks.limited.mockReturnValue(false);
  mocks.relay.mockResolvedValue(null);
  rows = [{ id: "req-1", status: "unconfirmed", confirm_token_hash: hash(TOKEN), confirm_expires_at: inHours(40) }];
  mocks.admin.mockReturnValue(fakeDb(rows));
});

describe("recruiter request confirm route", () => {
  it("confirms a valid token once and calls the relay once", async () => {
    const res = await POST(request(TOKEN));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(rows[0].status).toBe("confirmed");
    expect(rows[0].confirm_token_hash).toBeNull();
    expect(mocks.relay).toHaveBeenCalledTimes(1);
    expect(mocks.relay).toHaveBeenCalledWith("recruiter_request_confirmed", { request_id: "req-1" });
  });

  it("refuses a second use without calling the relay again", async () => {
    await POST(request(TOKEN));
    const again = await POST(request(TOKEN));
    expect(again.status).toBe(410);
    expect((await again.json()).ok).toBe(false);
    expect(mocks.relay).toHaveBeenCalledTimes(1);
  });

  it("refuses an expired token", async () => {
    rows[0].confirm_expires_at = inHours(-1);
    const res = await POST(request(TOKEN));
    expect(res.status).toBe(410);
    expect(rows[0].status).toBe("unconfirmed");
    expect(mocks.relay).not.toHaveBeenCalled();
  });

  it("refuses unknown and malformed tokens", async () => {
    for (const token of ["B".repeat(43), "short", 42, null, "A".repeat(42) + "!"]) {
      const res = await POST(request(token));
      expect(res.status).toBe(410);
    }
    expect(rows[0].status).toBe("unconfirmed");
    expect(mocks.relay).not.toHaveBeenCalled();
  });

  it("answers ok even when the relay fails", async () => {
    mocks.relay.mockRejectedValue(new Error("down"));
    const res = await POST(request(TOKEN));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("is rate limited", async () => {
    mocks.limited.mockReturnValue(true);
    expect((await POST(request(TOKEN))).status).toBe(429);
    expect(rows[0].status).toBe("unconfirmed");
  });

  it("has no GET handler, so opening the link never confirms", () => {
    expect("GET" in route).toBe(false);
    expect(Object.keys(route)).toEqual(["POST"]);
  });
});
