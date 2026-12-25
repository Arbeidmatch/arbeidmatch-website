import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { fetchMarketJob, fetchMarketJobs, fetchMarketReplacement } from "./fetch";

const CARD = { id: "M-1", kind: "market", state: "open", privateTest: false };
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

  it.each([403, 429])("does not repeat a rejected read (%i)", async (status) => {
    net.mockResolvedValue(answer(status, {}));
    expect((await fetchMarketJobs(null)).ok).toBe(false);
    expect(net).toHaveBeenCalledTimes(1);
  });

  it.each([
    { jobs: [CARD, CARD] },
    { jobs: [CARD, null] },
    { jobs: [{ ...CARD, state: "closed" }] },
    { jobs: [{ ...CARD, privateTest: true }] },
    { jobs: [CARD], staff: true },
    { jobs: [CARD], privateTest: true },
  ])("rejects an unsafe public list %#", async (data) => {
    net.mockResolvedValue(answer(200, { data }));
    expect(await fetchMarketJobs(null, 300)).toMatchObject({ ok: false, jobs: [] });
    expect(net).toHaveBeenCalledTimes(1);
  });

  it("allows a preview only on a read that is never shared", async () => {
    net.mockResolvedValue(answer(200, { data: { jobs: [{ ...CARD, privateTest: true }], staff: true, privateTest: true } }));
    expect(await fetchMarketJobs("preview", 300)).toMatchObject({ ok: true, staff: true });
    expect(net.mock.calls[0][1].cache).toBe("no-store");
    expect(net.mock.calls[0][1].next).toBeUndefined();
  });

  it("keeps a private detail out of an anonymous response", async () => {
    net.mockResolvedValue(answer(200, { data: { ...CARD, privateTest: true } }));
    expect(await fetchMarketJob(CARD.id, null)).toBeNull();
  });

  it("ORDER 1281: a copy that gave way leads to our own page, and nowhere else", async () => {
    net.mockResolvedValueOnce(answer(404, { error: "Not found", replacedBy: "/stilling/carpenter-1" }));
    expect(await fetchMarketReplacement("M-1", null)).toBe("/stilling/carpenter-1");
    for (const replacedBy of [undefined, "https://evil.example/stilling/x", "//evil.example", "/stilling/../admin", "/portal"]) {
      net.mockResolvedValueOnce(answer(404, { error: "Not found", replacedBy }));
      expect(await fetchMarketReplacement("M-1", null)).toBeNull();
    }
    net.mockResolvedValueOnce(answer(200, { data: CARD, replacedBy: "/stilling/x" }));
    expect(await fetchMarketReplacement("M-1", null)).toBeNull();
    net.mockRejectedValueOnce(new Error("down"));
    expect(await fetchMarketReplacement("M-1", null)).toBeNull();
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
