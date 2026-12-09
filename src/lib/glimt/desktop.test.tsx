import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GlimtRail, PerPageSwitch, Poster, VISITOR_RAIL, deskTradeSize } from "@/components/glimt/GlimtFeed";
import { GATE_CSS } from "@/components/glimt/GlimtGate";

const noop = () => undefined;

describe("Glimt on a computer (ORDER 857, boards Main and Menu)", () => {
  it("the rail for a visitor holds exactly the entries of board Menu, in its order", () => {
    expect([...VISITOR_RAIL]).toEqual(["Jobs", "Do you fit?", "Check my pay", "Create a profile", "Sign in"]);
    const html = renderToStaticMarkup(<GlimtRail open={false} onOpenChange={noop} onJobs={noop} onFit={noop} onPay={noop} registerHref="/candidate-register?source=glimt" signInHref="/candidate-login" />);
    const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual(["Glimt menu", ...VISITOR_RAIL]);
    expect(html).toContain('href="/candidate-register?source=glimt"');
    expect(html).toContain('href="/candidate-login"');
    // No profile entries for a visitor.
    expect(html).not.toMatch(/Profile|Applications|Messages|Settings/);
  });

  it("Per page offers 1, 2 and 4 and marks the chosen one", () => {
    const html = renderToStaticMarkup(<PerPageSwitch value={2} onChange={noop} />);
    expect([...html.matchAll(/aria-label="(\d) per page" aria-pressed="(true|false)"/g)].map((m) => [m[1], m[2]])).toEqual([
      ["1", "false"],
      ["2", "true"],
      ["4", "false"],
    ]);
  });

  it("the view switch offers Glimt on a computer too, not only under a phone's width", () => {
    const shown = GATE_CSS.split("\n").find((l) => l.includes('html[data-glimt="1"] .jv-glimt'));
    expect(shown).toBeDefined();
    expect(shown).toContain("display:inline-flex");
    expect(shown).not.toContain("@media");
  });

  it("a public advert's poster on a computer carries its trade and place at the poster's own scale (boards Mix, MixOne)", () => {
    const html = renderToStaticMarkup(<Poster advert={{ id: "M-1", trade: "Carpenter", place: "Bergen", tone: "building" }} radius={16} desk />);
    expect(html).toContain(">Carpenter<");
    expect(html).toContain(">Bergen<");
    expect(html).toContain("container-type:inline-size");
    expect(html).toContain("font-size:16.1cqw");
    // As drawn for a short trade; a long word is made smaller so it never runs off the poster.
    expect(deskTradeSize("Welder")).toBe(16.5);
    expect(deskTradeSize("Electrician")).toBeLessThan(16.5);
    expect(deskTradeSize("Warehouse worker")).toBe(12);
    expect(html).not.toMatch(/<img|ArbeidMatch/);
    // The small thumbs keep only the colours.
    expect(renderToStaticMarkup(<Poster advert={{ id: "M-1", trade: "Carpenter", place: "Bergen", tone: "building" }} small />)).not.toContain("Carpenter");
  });
});
