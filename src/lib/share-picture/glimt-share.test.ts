import { describe, expect, it } from "vitest";

import type { PublicJob } from "@/lib/jobs-fetch";
import { paySize, shareInputs, shareVersion, TEXT_WIDTH, textEm, titleSize, wrapLines } from "./glimt-share";

/** ORDER 953: what the Glimt-look share picture of a job draws. */

function job(over: Partial<PublicJob> & Record<string, unknown> = {}): PublicJob {
  return {
    id: "j1",
    title: "Pusser (murpuss) - Trondheim",
    title_en: "Plasterer - Trondheim",
    category: "Construction",
    industry: "construction",
    location: "Trondheim",
    country: "NO",
    hourly_rate_offer: 297,
    salary_fixed: null,
    salary_range_min: null,
    salary_range_max: null,
    salary_mode: null,
    engagement: "staffing",
    public_slug: "pusser-murpuss-trondheim-am-j-2026-6f2d9",
    image_url: "/api/public/job-card-image/pusser-murpuss-trondheim-am-j-2026-6f2d9?v=6&alt=x",
    ...over,
  } as PublicJob;
}

describe("the share picture's words", () => {
  it("a job with pay: Glimt's category, title, pay, place, employer and sign", () => {
    const i = shareInputs(job(), job());
    expect(i).toMatchObject({
      category: "BUILDING AND CIVIL WORKS",
      title: "Plasterer - Trondheim",
      pay: "297 NOK/hour",
      place: "Trondheim, Norway",
      employer: "ArbeidMatch",
      sign: "staffing",
    });
    expect(i.photo).toContain("/api/public/job-card-image/pusser-murpuss-trondheim-am-j-2026-6f2d9?v=6&alt=x");
  });

  it("a job without pay draws no pay line, never Glimt's 'Agreed at interview'", () => {
    const j = job({ hourly_rate_offer: null });
    expect(shareInputs(j, j).pay).toBeNull();
  });

  it("a job with no sign in Glimt has none here", () => {
    const j = job({ engagement: null });
    expect(shareInputs(j, j).sign).toBeNull();
    // The single-job answer carries no engagement: off the board, no sign is guessed.
    expect(shareInputs(job({ engagement: undefined })).sign).toBeNull();
  });

  it("the recruitment sign and its employer line follow Glimt", () => {
    const j = job({ engagement: "recruitment", employer_kind: "client_unnamed", employer_label: "ArbeidMatch" });
    expect(shareInputs(j, j)).toMatchObject({ sign: "recruitment", employer: "Employed by our network partner" });
  });

  it("the board's photo is used when the board has the job, the page's picture otherwise", () => {
    const detail = job({ image_url: "/api/public/job-card-image/pusser?v=page" });
    expect(shareInputs(detail, job()).photo).toContain("alt=x");
    expect(shareInputs(detail).photo).toContain("v=page");
  });

  it("the version changes when anything drawn changes", () => {
    const a = shareVersion(shareInputs(job(), job()));
    expect(a).toMatch(/^[0-9a-f]{12}$/);
    expect(shareVersion(shareInputs(job(), job()))).toBe(a);
    const paid = job({ hourly_rate_offer: 310 });
    expect(shareVersion(shareInputs(paid, paid))).not.toBe(a);
  });
});

describe("the title's size", () => {
  it("a short title keeps the mockup's 60 px", () => {
    expect(titleSize("Plasterer - Trondheim")).toBe(60);
  });

  it("a long title shrinks until it takes at most three lines, and is never cut", () => {
    const long = "Experienced industrial electricians and automation technicians for offshore maintenance (Norway - multiple locations)";
    const size = titleSize(long);
    expect(size).toBeLessThan(60);
    expect(wrapLines(long, size).length).toBeLessThanOrEqual(3);
    expect(wrapLines(long, size).join(" ")).toBe(long);
  });

  it("no single word runs past the column", () => {
    const size = titleSize("Anleggsmaskinførerassistent");
    expect(textEm("Anleggsmaskinførerassistent") * size).toBeLessThanOrEqual(TEXT_WIDTH);
  });

  it("the pay keeps 44 px and shrinks only when it would not fit one row", () => {
    expect(paySize("297 NOK/hour")).toBe(44);
    expect(paySize("382500-479700 NOK/year before tax and holiday pay")).toBeLessThan(44);
  });
});
