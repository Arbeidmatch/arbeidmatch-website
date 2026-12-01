import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./JobEngagement", () => ({ JobShareButton: () => null }));

import { JobsListing } from "./JobsListing";

/** ORDER 596: the "English works" pill on /jobs is a link like the trade pills, never a dead one. */
const base = { jobs: [], ok: true, heading: "Jobs", lede: "", total: 3 };

describe("the English works pill", () => {
  it("links to the filtered list with its count, and All stays chosen", () => {
    const html = renderToStaticMarkup(<JobsListing {...base} english={{ href: "/jobs?english=1", count: 2, on: false }} />);
    expect(html).toMatch(/<a class="pill" href="\/jobs\?english=1">English works <b>2<\/b><\/a>/);
    expect(html).toMatch(/<a class="pill on" aria-current="page" href="\/jobs">All/);
  });

  it("is the chosen pill when the filter is on, and All is not", () => {
    const html = renderToStaticMarkup(<JobsListing {...base} english={{ href: "/jobs?english=1", count: 0, on: true }} />);
    expect(html).toMatch(/<a class="pill on" aria-current="page" href="\/jobs\?english=1">English works <b>0<\/b>/);
    expect(html).toMatch(/<a class="pill" href="\/jobs">All/);
  });

  it("is left out when no job says English works", () => {
    const html = renderToStaticMarkup(<JobsListing {...base} english={{ href: "/jobs?english=1", count: 0, on: false }} />);
    expect(html).not.toContain("English works");
  });
});
