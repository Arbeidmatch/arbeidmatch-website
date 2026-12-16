import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GLIMT_CSS, HintArrow } from "@/components/glimt/GlimtFeed";

describe("the gold arrows of Glimt (ORDER 958)", () => {
  it("an arrow is the gold round button of the board, with its chevron, and no finger while idle", () => {
    const html = renderToStaticMarkup(<HintArrow />);
    expect(html).toContain('class="gh-ar"');
    expect(html).toContain("M6 9l6 6 6-6");
    expect(html).not.toContain("gh-fg");
  });

  it("the finger and its ring are drawn only on the arrow that is being tapped", () => {
    const html = renderToStaticMarkup(<HintArrow active />);
    expect(html).toContain("gh-fg");
    expect(html).toContain("gh-rp");
  });

  it("the style is the board's: 24 px round, gold ring 1.5 px, 44 px press area, finger 36 px, 3.2 s a step", () => {
    const rule = (sel: string) => GLIMT_CSS.split("\n").find((l) => l.startsWith(sel)) ?? "";
    expect(rule(".glimt .gh-ar{")).toContain("width:24px;height:24px;border-radius:50%;background:rgba(226,196,114,.2);box-shadow:inset 0 0 0 1.5px #E2C472");
    expect(rule(".glimt .gh-ar::after")).toContain("inset:-10px");
    expect(rule(".glimt .gh-fg{")).toContain("width:36px;height:36px");
    expect(rule(".glimt .gh-fg{")).toContain("3.2s 1");
    expect(rule(".glimt .gh-pulse")).toContain("2.4s");
  });

  it("with reduced motion there is no animation and the bottom line shows", () => {
    expect(GLIMT_CSS).toContain("@media (prefers-reduced-motion: reduce){.glimt *{animation:none!important}");
    expect(GLIMT_CSS).toContain(".glimt .gh-foot{opacity:1!important}");
  });
});
