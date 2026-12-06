import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import PageTransition from "./PageTransition";

describe("PageTransition (ORDER 713)", () => {
  it("serves the landing page visible, not at opacity 0 waiting for the scripts", () => {
    const html = renderToStaticMarkup(
      <PageTransition>
        <h1>Riktig kompetanse.</h1>
      </PageTransition>,
    );
    expect(html).toContain("Riktig kompetanse.");
    expect(html).not.toMatch(/opacity:\s*0/);
  });
});
