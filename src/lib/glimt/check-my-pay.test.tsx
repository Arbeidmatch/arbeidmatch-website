import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import nextConfig from "../../../next.config";
import { GlimtPayFailed, payFrameLoad, payFrameCatchLinks, GlimtRail, payFrameHref, VISITOR_RAIL } from "@/components/glimt/GlimtFeed";
import { PAY_FRAME_CSS, payFramed } from "@/app/info-salary/frame";
import { glimtPayFacts } from "@/lib/glimt/feed-server";
import type { PayPayload } from "@/lib/pay/types";
import fixture from "@/lib/pay/fixture.test-data.json";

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

  it("every page may frame this site, because moving to /jobs inside the site keeps the first page's policy (DEV-6756ZB)", async () => {
    for (const path of ["/", "/info-salary", "/info-salary/carpenter", "/stilling/x", "/for-candidates", "/prosjekter", "/recos"]) {
      expect((await headersFor(path))["Content-Security-Policy"]).toMatch(/frame-src 'self' /);
    }
  });

  it("/info-salary and /info-salary/<trade> may be framed by this site and by no other", async () => {
    for (const path of ["/info-salary", "/info-salary/electrician"]) {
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

  it("/jobs, /stilling/<x> and the home page keep refusing every frame (ORDER 950)", async () => {
    for (const path of ["/", "/jobs", "/stilling/x"]) {
      const h = await headersFor(path);
      expect(h["X-Frame-Options"]).toBe("DENY");
      expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    }
  });

  it("no rule lets another origin frame a page", async () => {
    const rules = ((await nextConfig.headers?.()) ?? []) as Rule[];
    for (const r of rules) {
      for (const h of r.headers) {
        if (h.key === "X-Frame-Options") expect(["DENY", "SAMEORIGIN"]).toContain(h.value);
        const fa = h.key === "Content-Security-Policy" ? /frame-ancestors ([^;]*)/.exec(h.value)?.[1].trim() : undefined;
        if (fa !== undefined) expect(["'none'", "'self'"]).toContain(fa);
      }
    }
  });

  it("with a trade in the pay check the rail offers Check my pay; without one it does not", () => {
    const payload = fixture as unknown as PayPayload;
    expect(glimtPayFacts(payload).live).toBe(true);
    expect(glimtPayFacts({ ...payload, trades: [] }).live).toBe(false);
    const html = renderToStaticMarkup(<GlimtRail open={false} onOpenChange={noop} onJobs={noop} onFit={noop} onPay={noop} registerHref="/r" signInHref="/s" />);
    const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual(["Glimt menu", ...VISITOR_RAIL]);
  });

  it("Glimt frames the pay check with frame=1, and only frame=1 hides the site's header and footer", () => {
    expect(payFrameHref("electrician")).toBe("/info-salary/electrician?frame=1");
    expect(payFrameHref(null)).toBe("/info-salary?frame=1");
    expect(payFramed("1")).toBe(true);
    expect(payFramed(undefined)).toBe(false);
    expect(payFramed(["1", "1"])).toBe(false);
    expect(PAY_FRAME_CSS).toMatch(/\.s-h/);
    expect(PAY_FRAME_CSS).toMatch(/\.s-f/);
  });

  it("a frame that could not load shows one line and the same address in a new tab", () => {
    const html = renderToStaticMarkup(<GlimtPayFailed href="/info-salary/electrician" />);
    expect(html).toContain("The pay check could not be opened");
    expect(html).toContain('href="/info-salary/electrician"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("Open in a new tab");
    // .gl-btn grows (flex:1); in this column the button filled the whole screen (DEV-6756ZB).
    expect(html).toContain("flex:none");
  });

  it("a job pressed inside the pay check opens in the whole window, it is not a failed frame (18.12.2026)", () => {
    const frameAt = (href: string, payCheck: boolean) =>
      ({ contentDocument: { querySelector: () => (payCheck ? {} : null) }, contentWindow: { location: { href } } }) as unknown as HTMLIFrameElement;
    expect(payFrameLoad(frameAt("https://www.arbeidmatch.no/info-salary/bricklayer?frame=1", true), false)).toEqual({ kind: "ok" });
    expect(payFrameLoad(frameAt("https://www.arbeidmatch.no/jobs/m/M-1", false), true)).toEqual({ kind: "left", href: "https://www.arbeidmatch.no/jobs/m/M-1" });
    // The pay check never showed: that is still a failed frame.
    expect(payFrameLoad(frameAt("https://www.arbeidmatch.no/404", false), false)).toEqual({ kind: "failed" });
    // A page the browser refused cannot be read: failed, never a blind jump.
    const refused = { get contentDocument() { throw new Error("blocked"); }, get contentWindow() { throw new Error("blocked"); } } as unknown as HTMLIFrameElement;
    expect(payFrameLoad(refused, true)).toEqual({ kind: "failed" });
  });

  it("a job link pressed in the pay check is caught and opened in the whole window", () => {
    let handler: (e: unknown) => void = () => {};
    const doc = { baseURI: "https://www.arbeidmatch.no/info-salary?frame=1", addEventListener: (_: string, h: (e: unknown) => void) => { handler = h; } };
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { location: { origin: "https://www.arbeidmatch.no" } };
    try {
      const opened: string[] = [];
      payFrameCatchLinks({ contentDocument: doc } as unknown as HTMLIFrameElement, (h) => opened.push(h));
      const press = (href: string, target = "") => {
        let prevented = false;
        const a = { href, target };
        handler({ target: { closest: () => a }, defaultPrevented: false, button: 0, preventDefault: () => { prevented = true; } });
        return prevented;
      };
      expect(press("https://www.arbeidmatch.no/jobs/m/M-1")).toBe(true);
      expect(opened).toEqual(["https://www.arbeidmatch.no/jobs/m/M-1"]);
      expect(press("https://www.arbeidmatch.no/info-salary/bricklayer?frame=1")).toBe(false);
      expect(press("https://example.com/x")).toBe(false);
      expect(press("https://www.arbeidmatch.no/jobs/m/M-2", "_blank")).toBe(false);
      expect(opened).toHaveLength(1);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
