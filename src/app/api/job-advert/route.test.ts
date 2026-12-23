import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/atsRelay", () => ({ atsRelay: vi.fn(async () => null) }));
vi.mock("@/lib/jobs-fetch", () => ({
  fetchPublicJob: vi.fn(async (slug: string) =>
    slug === "tiler-trondheim-am-j-2026-00001"
      ? { id: "job-1", public_slug: slug, location: "Trondheim", country: "Norway", description_html: "<p>Head<br />Opening.</p><ul><li>Rest</li></ul>" }
      : null,
  ),
}));
vi.mock("@/lib/market-jobs/fetch", () => ({ fetchMarketJob: vi.fn(async () => null), previewTokenFromCookies: vi.fn(async () => null) }));

import { atsRelay } from "@/lib/atsRelay";
import { ADVERT_RATE } from "@/lib/job-detail/advert-payload";
import { GET } from "./route";

function req(ip: string, query: string, ua = "Mozilla/5.0") {
  return new NextRequest(`https://www.arbeidmatch.no/api/job-advert?${query}`, { headers: { "x-forwarded-for": ip, "user-agent": ua, host: "www.arbeidmatch.no" } });
}

const OWN = "kind=own&ref=tiler-trondheim-am-j-2026-00001";

describe("/api/job-advert (ORDER 1285, DO 4)", () => {
  beforeEach(() => vi.mocked(atsRelay).mockClear());

  it("answers a person with the whole advert", async () => {
    const res = await GET(req("203.0.113.1", OWN));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.languages[0].html).toContain("<li>Rest</li>");
  });

  it("stops one address after the limit, and not the next address", async () => {
    const ip = "203.0.113.9";
    for (let i = 0; i < ADVERT_RATE.max; i++) expect((await GET(req(ip, OWN))).status).toBe(200);
    const limited = await GET(req(ip, OWN));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
    expect((await GET(req("203.0.113.10", OWN))).status).toBe(200);
  });

  it("refuses the assistants' crawlers and a malformed reference", async () => {
    expect((await GET(req("203.0.113.2", OWN, "Mozilla/5.0 (compatible; GPTBot/1.2)"))).status).toBe(403);
    expect((await GET(req("203.0.113.3", "kind=own&ref=../etc"))).status).toBe(400);
    expect((await GET(req("203.0.113.3", "kind=market&ref=abc"))).status).toBe(400);
  });

  it("counts only when the page asks, with the kind and the job and nothing about the visitor", async () => {
    await GET(req("203.0.113.4", OWN));
    expect(atsRelay).not.toHaveBeenCalled();
    await GET(req("203.0.113.4", `${OWN}&count=1`));
    expect(atsRelay).toHaveBeenCalledWith("job_view_more", { host: "www.arbeidmatch.no", kind: "own", job: "job-1" });
  });
});
