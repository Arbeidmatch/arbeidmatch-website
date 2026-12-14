import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { middleware } from "./middleware";

const req = (path: string, init: { cookie?: string; rsc?: boolean } = {}) =>
  new NextRequest(`https://www.arbeidmatch.no${path}`, {
    headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.rsc ? { rsc: "1" } : {}) },
  });

const rewrittenTo = (res: Response) => res.headers.get("x-middleware-rewrite");

describe("ORDER 1067: /jobs from the edge for everybody but staff", () => {
  it("rewrites a visitor's plain page load to /jobs/edge/list, tracking parameters dropped", async () => {
    expect(rewrittenTo(await middleware(req("/jobs")))).toBe("https://www.arbeidmatch.no/jobs/edge/list");
    expect(rewrittenTo(await middleware(req("/jobs?fbclid=abc&utm_source=fb")))).toBe("https://www.arbeidmatch.no/jobs/edge/list");
  });

  it("keeps a list the query decides on /jobs, never in the edge copy", async () => {
    for (const q of ["?search=tomrer", "?lang=no", "?english=1"]) expect(rewrittenTo(await middleware(req(`/jobs${q}`)))).toBeNull();
  });

  it("never keeps a request carrying the staff preview cookie", async () => {
    const res = await middleware(req("/jobs", { cookie: "am_market_preview=abc" }));
    expect(rewrittenTo(res)).toBeNull();
  });

  it("leaves the router's own requests on /jobs", async () => {
    for (const r of [req("/jobs", { rsc: true }), req("/jobs?_rsc=x1")]) {
      const res = await middleware(r);
      expect(rewrittenTo(res)).toBeNull();
    }
  });

  it("leaves the trade and town pages alone", async () => {
    const res = await middleware(req("/jobs/carpenter"));
    expect(rewrittenTo(res)).toBeNull();
  });
});
