import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { middleware } from "./middleware";

const req = (path: string, init: { cookie?: string; rsc?: boolean } = {}) =>
  new NextRequest(`https://www.arbeidmatch.no${path}`, {
    headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.rsc ? { rsc: "1" } : {}) },
  });

const rewrittenTo = (res: Response) => res.headers.get("x-middleware-rewrite");

describe("ORDER 1067: /jobs from the edge for everybody but staff", () => {
  it("rewrites a visitor's page load to /jobs/edge, query kept, marked for the edge", async () => {
    const res = await middleware(req("/jobs?search=tomrer"));
    expect(rewrittenTo(res)).toBe("https://www.arbeidmatch.no/jobs/edge?search=tomrer");
    expect(res.headers.get("Vercel-CDN-Cache-Control")).toBe("max-age=300, stale-while-revalidate=600");
  });

  it("never keeps a request carrying the staff preview cookie", async () => {
    const res = await middleware(req("/jobs", { cookie: "am_market_preview=abc" }));
    expect(rewrittenTo(res)).toBeNull();
    expect(res.headers.get("Vercel-CDN-Cache-Control")).toBeNull();
  });

  it("leaves the router's own requests on /jobs", async () => {
    for (const r of [req("/jobs", { rsc: true }), req("/jobs?_rsc=x1")]) {
      const res = await middleware(r);
      expect(rewrittenTo(res)).toBeNull();
      expect(res.headers.get("Vercel-CDN-Cache-Control")).toBeNull();
    }
  });

  it("leaves the trade and town pages alone", async () => {
    const res = await middleware(req("/jobs/carpenter"));
    expect(rewrittenTo(res)).toBeNull();
  });
});
