import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const board = vi.fn();
const market = vi.fn();
const token = vi.fn();

vi.mock("@/lib/jobs-facets", () => ({ getBoard: () => board() }));
vi.mock("@/lib/market-jobs/fetch", () => ({ fetchMarketJobs: (t: string | null) => market(t), previewTokenFromCookies: () => token() }));
vi.mock("@/lib/glimt/feed-server", () => ({ glimtJobOf: (j: { id: string }) => ({ id: j.id }) }));
vi.mock("@/lib/glimt/public-advert", () => ({ glimtFeedJobs: (own: unknown[], m: unknown[]) => [...own, ...m] }));

import { GET } from "./route";

const req = (path: string) => new NextRequest(`https://www.arbeidmatch.no${path}`);

describe("ORDER 1067: /jobs/glimt.json", () => {
  it("does not cache a partial feed during a firm advert outage", async () => {
    board.mockResolvedValue({ jobs: [], ok: true, firmUnavailable: true, glimt: { trades: [] } });
    const res = await GET(req("/jobs/glimt.json"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  beforeEach(() => {
    board.mockReset();
    market.mockReset();
    token.mockReset();
    market.mockResolvedValue({ jobs: [{ id: "M-1" }], privateTest: false, staff: false, ok: true });
    token.mockResolvedValue("tok");
  });

  it("is never cached when the board could not be read", async () => {
    board.mockResolvedValue({ jobs: [], ok: false, glimt: null });
    const res = await GET(req("/jobs/glimt.json"));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("gives every visitor the same jobs from the CDN, read without any preview", async () => {
    board.mockResolvedValue({ jobs: [{ id: "o1" }], ok: true, glimt: { trades: [] } });
    const res = await GET(req("/jobs/glimt.json"));
    expect(res.headers.get("cache-control")).toContain("s-maxage=300");
    expect(token).not.toHaveBeenCalled();
    expect(market).toHaveBeenCalledWith(null);
    expect((await res.json()).jobs).toEqual([{ id: "o1" }, { id: "M-1" }]);
  });

  it("without the market jobs answers our own for this visitor and keeps nothing", async () => {
    board.mockResolvedValue({ jobs: [{ id: "o1" }], ok: true, glimt: { trades: [] } });
    market.mockResolvedValue({ jobs: [], privateTest: false, staff: false, ok: false });
    const res = await GET(req("/jobs/glimt.json"));
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect((await res.json()).jobs).toEqual([{ id: "o1" }]);
  });

  it("a staff preview is read with the visitor's own cookie and never kept anywhere", async () => {
    board.mockResolvedValue({ jobs: [], ok: true, glimt: { trades: [] } });
    const res = await GET(req("/jobs/glimt.json?preview=1"));
    expect(market).toHaveBeenCalledWith("tok");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
