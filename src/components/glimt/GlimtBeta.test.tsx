import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GLIMT_BETA_HEADING, GLIMT_BETA_TEXT, GlimtBetaBadge, GlimtBetaBody } from "@/components/glimt/GlimtFeed";

const noop = () => {};

describe("ORDER 961: the Glimt Beta badge and its window", () => {
  it("the badge is a button with the approved accessible name", () => {
    const html = renderToStaticMarkup(<GlimtBetaBadge onOpen={noop} />);
    expect(html).toContain('aria-label="Glimt is in beta. What does that mean?"');
    expect(html).toContain("<button");
    expect(html).toContain(">Beta<");
  });

  it("the window carries the approved heading and text word for word, with Close and Tell support", () => {
    const html = renderToStaticMarkup(<GlimtBetaBody onClose={noop} />);
    expect(GLIMT_BETA_HEADING).toBe("Glimt is in beta");
    expect(GLIMT_BETA_TEXT).toBe("Glimt is new and still being built. If something does not work as it should, tell support and we fix it.");
    expect(html).toContain(`<h2`);
    expect(html).toContain(">Glimt is in beta</h2>");
    expect(html).toContain(">Glimt is new and still being built. If something does not work as it should, tell support and we fix it.</p>");
    expect(html).toContain(">Close</button>");
    expect(html).toContain("Tell support");
  });

  it("names no address or contact in the window", () => {
    const html = renderToStaticMarkup(<GlimtBetaBody onClose={noop} />);
    expect(html).not.toMatch(/@|mailto:|tel:/);
  });

  it("sits in both headers (phone and computer) and closes through the shared sheet and Back history", () => {
    const src = readFileSync("src/components/glimt/GlimtFeed.tsx", "utf8");
    expect(src.match(/<GlimtBetaBadge /g)?.length).toBe(2);
    expect(src).toContain("beta: () => setBetaOpen(false)");
    expect(src).toContain('betaOpen && "beta"');
    expect(src).toMatch(/\{betaOpen\s+\? sheet\(\s+\(\) => setBetaOpen\(false\)/);
  });
});
