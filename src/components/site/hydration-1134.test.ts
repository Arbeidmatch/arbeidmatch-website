import { readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ReportAdvert } from "@/components/jobs/MarketJobClient";

import { siteLang, sitePath } from "./siteNav";

const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), "utf8");

/**
 * ORDER 1134: arbeidmatch.no/ and /jobs/m/<id> threw React error 418 on every
 * visit (measured 17 December 2026), so the page was drawn twice.
 */
describe("server and browser draw the same shell on the front page (ORDER 1134)", () => {
  it("reads the front page regenerated as /index as the front page", () => {
    expect(sitePath("/index")).toBe("/");
    expect(sitePath("/index/")).toBe("/");
    expect(siteLang(sitePath("/index"))).toBe(siteLang(sitePath("/")));
    expect(siteLang(sitePath("/index"))).toBe("no");
  });

  it("leaves every other path as it is", () => {
    expect(sitePath(null)).toBe("/");
    expect(sitePath("/")).toBe("/");
    expect(sitePath("/jobs/m/M-1")).toBe("/jobs/m/M-1");
    expect(sitePath("/indexes")).toBe("/indexes");
  });

  it("every layout component that draws by path reads it through sitePath", () => {
    for (const file of [
      ["site", "SiteHeader.tsx"],
      ["site", "SiteFooter.tsx"],
      ["site", "sheet", "SheetHost.tsx"],
      ["client", "DeferredAppOverlays.tsx"],
    ]) {
      const src = read("src", "components", ...file);
      expect(src, file).toContain("sitePath(usePathname())");
      expect(src, file).not.toMatch(/usePathname\(\)\s*\?\?/);
    }
  });
});

describe("the market job page nests valid HTML (ORDER 1134)", () => {
  it("Report this advert carries block content a paragraph cannot hold", () => {
    const html = renderToStaticMarkup(createElement(ReportAdvert, { id: "M-1", lang: "en" }));
    expect(html).toMatch(/<dialog[\s>]/);
  });

  it("no paragraph on the page wraps Report this advert", () => {
    const src = read("src", "app", "jobs", "m", "[id]", "page.tsx");
    const paragraphs = src.match(/<p[\s>][\s\S]*?<\/p>/g) ?? [];
    for (const p of paragraphs) expect(p).not.toContain("<ReportAdvert");
    // ORDER 1285: the Job ID line of the approved page is a div too.
    expect(src).toMatch(/<div className="jd-meta-line">\s*<span>[\s\S]*?<ReportAdvert[\s\S]*?<\/div>/);
  });
});
