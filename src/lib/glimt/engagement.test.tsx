import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EngagementSign } from "@/components/glimt/GlimtFeed";
import { glimtEngagement } from "./feed";

describe("Glimt sign on a job's picture (ORDER 852)", () => {
  it("carries RecOS's answer as its own field, and nothing else", () => {
    expect(glimtEngagement("staffing")).toBe("staffing");
    expect(glimtEngagement("recruitment")).toBe("recruitment");
    expect(glimtEngagement(null)).toBeNull();
    expect(glimtEngagement(undefined)).toBeNull();
    expect(glimtEngagement("market")).toBeNull();
    expect(glimtEngagement("")).toBeNull();
  });

  it("staffing draws the gold animated We employ", () => {
    const html = renderToStaticMarkup(<EngagementSign engagement="staffing" />);
    expect(html).toContain("We employ");
    expect(html).toContain("gl-we");
    expect(html).not.toContain("We recruit");
  });

  it("recruitment draws the still We recruit, without the animation class", () => {
    const html = renderToStaticMarkup(<EngagementSign engagement="recruitment" />);
    expect(html).toContain("We recruit");
    expect(html).not.toContain("gl-we");
    expect(html).not.toContain("We employ");
  });

  it("an unknown employer draws no sign at all", () => {
    expect(renderToStaticMarkup(<EngagementSign engagement={null} />)).toBe("");
  });
});
