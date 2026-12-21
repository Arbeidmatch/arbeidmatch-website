import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const board = vi.fn();
const market = vi.fn();
const token = vi.fn();

vi.mock("@/lib/jobs-facets", () => ({ getBoard: () => board() }));
vi.mock("@/lib/market-jobs/fetch", () => ({ fetchMarketJobs: (t: string | null) => market(t), previewTokenFromCookies: () => token() }));

import { GET } from "./route";

const JOB = { id: "o1", title: "Carpenter", category: null, location: "Bergen", country: "Norway", hourly_rate_offer: 250, accommodation_provided: null, public_slug: "carpenter-am-j-2026-1a", published_at: null, created_at: null, public_views: null, public_likes: null };

const MARKET = { id: "M-1", kind: "market", trade: { key: "x", en: "X", no: "x" } };

function req(path: string) {
  return new NextRequest(`https://www.arbeidmatch.no${path}`);
}

describe("ORDER 711: /jobs/index.json", () => {
  it("does not cache a partial feed during a firm advert outage", async () => {
    board.mockResolvedValue({ jobs: [], ok: true, firmUnavailable: true, glimt: { trades: [] } });
    const res = await GET(req("/jobs/index.json"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  beforeEach(() => {
    board.mockReset();
    market.mockReset();
    token.mockReset();
    market.mockResolvedValue({ jobs: [MARKET], privateTest: false, staff: false, ok: true });
    token.mockResolvedValue("tok");
  });

  it("is never cached when the board could not be read, so no visitor is told there is no work", async () => {
    board.mockResolvedValue({ jobs: [], totalOpen: 0, ok: false, industries: [], locations: [] });
    const res = await GET(req("/jobs/index.json"));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("is never cached when the market jobs could not be read, so nobody is shown only our own jobs", async () => {
    board.mockResolvedValue({ jobs: [JOB], totalOpen: 1, ok: true, industries: [], locations: [] });
    market.mockResolvedValue({ jobs: [], privateTest: false, staff: false, ok: false });
    const res = await GET(req("/jobs/index.json?m=1"));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("sends a true empty market list but keeps it for nobody else", async () => {
    board.mockResolvedValue({ jobs: [JOB], totalOpen: 1, ok: true, industries: [], locations: [] });
    market.mockResolvedValue({ jobs: [], privateTest: false, staff: false, ok: true });
    const res = await GET(req("/jobs/index.json"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("is kept at the CDN for five minutes for everybody, and asks RecOS without any preview", async () => {
    board.mockResolvedValue({ jobs: [JOB], totalOpen: 1, ok: true, industries: [], locations: [] });
    const res = await GET(req("/jobs/index.json"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=300");
    expect(market).toHaveBeenCalledWith(null);
    expect(token).not.toHaveBeenCalled();
    const body = await res.json();
    expect(body.v).toBe(1);
    expect(body.own.map((r: { id: string }) => r.id)).toEqual(["o1"]);
  });

  it("reads a staff preview with the visitor's own cookie and keeps it nowhere", async () => {
    board.mockResolvedValue({ jobs: [JOB], totalOpen: 1, ok: true, industries: [], locations: [] });
    market.mockResolvedValue({ jobs: [{ id: "M-1", kind: "market", trade: { key: "x", en: "X", no: "x" }, words: "long advert text" }], privateTest: true, staff: true, ok: true });
    const res = await GET(req("/jobs/index.json?preview=1"));
    expect(market).toHaveBeenCalledWith("tok");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const body = await res.json();
    expect(body.market[0].words).toBeUndefined();
    expect(body.staff).toBe(true);
  });
});
