import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { PAY_FRAME_CSS } from "@/app/info-salary/frame";

const css = readFileSync(join(process.cwd(), "src/app/site.css"), "utf8");

// Mobile audit, 17 December 2026: written as "backdrop-filter; -webkit-backdrop-filter", the build kept only the
// prefixed line, which Chrome does not read, so on Android every glass bar showed the page through it unblurred.
describe("site.css glass keeps its blur in every browser", () => {
  it("the standard backdrop-filter comes after the prefixed one in every rule", () => {
    expect(css).not.toMatch(/(^|[;{\s])backdrop-filter:[^;}]+;\s*-webkit-backdrop-filter/);
    const rules = css.match(/\{[^{}]*backdrop-filter[^{}]*\}/g) ?? [];
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r).toMatch(/(^|[;{\s])backdrop-filter:/);
  });

  it("on a phone the job page reactions end above the Apply bar", () => {
    expect(css).toContain(".ams .jp-apart{top:calc(100dvh - 350px - var(--ck-h,0px) - env(safe-area-inset-bottom))}");
  });

  it("while the cookie bar is up, the buttons at the bottom rise above it (19 December 2026)", () => {
    expect(css).toContain(".ams .mj-react{position:sticky;bottom:calc(24px + var(--ck-h,0px));");
    expect(css).toContain(".ams .jobbar{position:sticky;bottom:var(--ck-h,0px);");
  });

  it("inside Glimt's window the pay check header keeps clear of the close button", () => {
    expect(PAY_FRAME_CSS).toMatch(/\.pc \.hd\{padding-right:68px/);
  });
});
