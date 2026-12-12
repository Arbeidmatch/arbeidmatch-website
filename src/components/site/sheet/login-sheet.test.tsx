import { readFileSync } from "node:fs";
import { join } from "node:path";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

let mockPath = "/";
vi.mock("next/navigation", () => ({ usePathname: () => mockPath }));

import { SITE_PATHS, pageSide } from "@/components/site/siteNav";

import type { SheetProps } from "./SheetHost";
import { LoginSheet, MenuSheet } from "./sheets";

const props = { open: true, close: () => undefined, openSheet: () => undefined, preset: {} } as unknown as Omit<SheetProps, "lang">;
const html = (lang: "no" | "en") => renderToStaticMarkup(<LoginSheet lang={lang} {...props} />);

describe("which way in a page belongs to (ORDER 1028)", () => {
  it("names the candidate pages", () => {
    for (const p of ["/jobs", "/jobs/abc", "/stilling/murer-oslo", "/for-candidates", "/for-candidates/questions"]) {
      expect(pageSide(p)).toBe("candidate");
    }
  });

  it("names the firm pages", () => {
    for (const p of ["/for-employers", "/prosjekter", "/prosjekter/abc", "/prosjekt/abc", "/min-side", "/min-side/abc", "/request", "/bemanning-trondheim", "/for-staffing-agencies", "/welding-specialists"]) {
      expect(pageSide(p)).toBe("firm");
    }
  });

  it("leaves the front page, contact, about and the policies to neither side", () => {
    for (const p of ["/", "/contact", "/about", "/privacy", "/terms", "/legal"]) expect(pageSide(p)).toBe("neither");
  });
});

describe("the Log in window (ORDER 1028)", () => {
  beforeEach(() => {
    mockPath = "/";
  });

  it("on a firm page holds the two firm doors only, and Min side opens the form at once", () => {
    mockPath = "/for-employers";
    const out = html("no");
    expect(out).toContain("Min side for bedrifter");
    expect(out).toContain("Forsprang");
    expect(out).not.toContain("Kandidat eller ansatt");
    expect(out).not.toContain("kunder");
    expect(out).toContain(`href="${SITE_PATHS.minSideLogin}"`);
    expect(out).not.toContain(`href="${SITE_PATHS.minSide}"`);
  });

  it("on a candidate page holds the candidate door only", () => {
    mockPath = "/jobs";
    const out = html("en");
    expect(out).toContain("Candidate or employee");
    expect(out).not.toContain("Min side");
    expect(out).not.toContain("Forsprang");
  });

  it("on the front page holds two named groups, firms first in Norwegian and candidates first in English", () => {
    const no = html("no");
    expect(no).toContain("For bedrifter");
    expect(no).toContain("For kandidater");
    expect(no.indexOf("For bedrifter")).toBeLessThan(no.indexOf("For kandidater"));
    expect(no).toContain("Min side for bedrifter");
    const en = html("en");
    expect(en).toContain("For candidates");
    expect(en).toContain("For bedrifter");
    expect(en.indexOf("For candidates")).toBeLessThan(en.indexOf("For bedrifter"));
    expect(en).toContain("Min side for Bedrift");
    expect(en).not.toContain("clients");
  });

  it("the phone menu leads straight to the candidate sign-in on a candidate page, and opens the window elsewhere", () => {
    mockPath = "/jobs";
    expect(renderToStaticMarkup(<MenuSheet lang="en" {...props} />)).toContain(`href="${SITE_PATHS.candidateLogin}"`);
    mockPath = "/for-employers";
    expect(renderToStaticMarkup(<MenuSheet lang="no" {...props} />)).not.toContain(`href="${SITE_PATHS.candidateLogin}"`);
  });
});

describe("the sign-in entries in the source (ORDER 1028)", () => {
  const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), "utf8");

  it("the header's Log in is a link to the candidate sign-in on a candidate page", () => {
    const src = read("src", "components", "site", "SiteHeader.tsx");
    expect(src).toMatch(/isCandidatePath\(pathname\) \? \(\s*<Link href=\{SITE_PATHS\.candidateLogin\} className="login"/);
  });

  it("/min-side opens the sign-in dialog on arrival and the firm page row opens it without a window", () => {
    expect(read("src", "app", "min-side", "page.tsx")).toContain("<OpenLoginOnArrival />");
    expect(read("src", "components", "site", "firms", "ForBedrifter.tsx")).toContain("href={SITE_PATHS.minSideLogin}");
    expect(read("src", "components", "prosjekter", "OpenLoginOnArrival.tsx")).toContain("#logg-inn");
  });

  it("no label on the site still says Min side for clients or kunder", () => {
    for (const f of [["src", "components", "site", "sheet", "sheets.tsx"], ["src", "components", "site", "firms", "ForBedrifter.tsx"]]) {
      expect(read(...f)).not.toMatch(/Min side for (clients|kunder)/);
    }
  });
});
