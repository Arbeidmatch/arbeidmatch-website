import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { fetchMarketJobs } from "./fetch";

const CARD = { id: "M-1", kind: "market" };
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe("fetchMarketJobs: no jobs and no answer are two things (16 December 2026)", () => {
  const net = vi.fn();
  beforeEach(() => {
    net.mockReset();
    vi.stubGlobal("fetch", net);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("a timeout on both tries is not ok", async () => {
    net.mockRejectedValue(new DOMException("slow", "TimeoutError"));
    expect(await fetchMarketJobs(null)).toMatchObject({ jobs: [], ok: false });
    expect(net).toHaveBeenCalledTimes(2);
  });

  it("a first try that fails is asked once more", async () => {
    net.mockResolvedValueOnce(answer(503, {})).mockResolvedValueOnce(answer(200, { data: { jobs: [CARD] } }));
    const out = await fetchMarketJobs(null);
    expect(out.ok).toBe(true);
    expect(out.jobs).toHaveLength(1);
  });

  it("an empty list RecOS really answered is ok", async () => {
    net.mockResolvedValue(answer(200, { data: { jobs: [] } }));
    expect(await fetchMarketJobs(null)).toMatchObject({ jobs: [], ok: true });
    expect(net).toHaveBeenCalledTimes(1);
  });
});
