import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import nextConfig from "../../../next.config";
import { GlimtRail, VISITOR_RAIL } from "@/components/glimt/GlimtFeed";
import { glimtPayFacts } from "@/lib/glimt/feed-server";

const noop = () => undefined;

type Rule = { source: string; headers: { key: string; value: string }[] };

/** The headers the last matching rule leaves for a path, as Next.js applies them (a later rule wins per key). */
async function headersFor(path: string): Promise<Record<string, string>> {
  const rules = ((await nextConfig.headers?.()) ?? []) as Rule[];
  const out: Record<string, string> = {};
  for (const r of rules) {
    const re = new RegExp(`^${r.source.replace("/:path*", "(?:/.*)?").replace("(.*)", ".*")}$`);
    if (!re.test(path)) continue;
    for (const h of r.headers) out[h.key] = h.value;
  }
  return out;
}

describe("Glimt's Check my pay opens (DEV-SBY7V8)", () => {
  it("/jobs may frame its own pages, so the pay window is not refused by the page around it", async () => {
    const csp = (await headersFor("/jobs"))["Content-Security-Policy"];
    expect(csp).toMatch(/frame-src 'self' /);
  });

  it("/pay and /pay/<trade> may be framed by this site and by no other", async () => {
    for (const path of ["/pay", "/pay/electrician"]) {
      const h = await headersFor(path);
      expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
      expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'self'");
      expect(h["Content-Security-Policy"]).not.toContain("frame-ancestors 'none'");
    }
  });

  it("every other page still refuses every frame", async () => {
    const h = await headersFor("/");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  });

  it("without a pay check for this visitor (/pay is a 404) the rail offers no Check my pay", () => {
    expect(glimtPayFacts(null).live).toBe(false);
    const html = renderToStaticMarkup(<GlimtRail open={false} onOpenChange={noop} onJobs={noop} onFit={noop} registerHref="/r" signInHref="/s" />);
    const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual(["Glimt menu", ...VISITOR_RAIL.filter((l) => l !== "Check my pay")]);
  });
});
