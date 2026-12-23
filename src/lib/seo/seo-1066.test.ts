import { describe, expect, it, vi } from "vitest";

import { baseSalaryOf, jobPosting, placeOf, salaryUnitOf } from "@/components/seo/JobPostingJsonLd";
import type { PublicJob } from "@/lib/jobs-fetch";

/** ORDER 1066: the sharing picture of a job page, and the pay and region in its JobPosting. */

const wanted = vi.hoisted(() => ({ job: null as Record<string, unknown> | null }));
vi.mock("@/lib/jobs-fetch", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/jobs-fetch")>();
  return { ...real, fetchPublicJob: vi.fn(async () => wanted.job) };
});
// ORDER 953: the page reads the board row Glimt draws; no network in a test.
vi.mock("@/lib/jobs-facets", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/jobs-facets")>();
  return { ...real, getBoard: vi.fn(async () => ({ jobs: [] })) };
});

function job(over: Partial<PublicJob> & Record<string, unknown> = {}): PublicJob {
  return {
    id: "j1",
    title: "Plumbers",
    category: "Plumbing",
    location: "Fyresdal Telemark",
    country: "Norway",
    hourly_rate_offer: null,
    salary_fixed: null,
    salary_range_min: null,
    salary_range_max: null,
    salary_mode: null,
    accommodation_provided: false,
    rotation: null,
    shift_type: null,
    required_driver_licenses: null,
    public_applies: null,
    public_views: null,
    public_likes: null,
    public_slug: "plumbers-fyresdal-telemark-am-j-2026-a398c",
    public_show_company: false,
    external_image_url: null,
    image_url: "/api/public/job-card-image/plumbers-fyresdal-telemark-am-j-2026-a398c?v=6",
    published_at: "2026-12-13T10:00:00.000Z",
    created_at: "2026-12-13T10:00:00.000Z",
    ...over,
  } as PublicJob;
}

describe("baseSalary", () => {
  it("a single hourly offer", () => {
    expect(baseSalaryOf(job({ hourly_rate_offer: 297 }))).toEqual({
      "@type": "MonetaryAmount",
      currency: "NOK",
      value: { "@type": "QuantitativeValue", unitText: "HOUR", value: 297 },
    });
  });

  it("a range, as minValue and maxValue, per hour", () => {
    const p = jobPosting(job({ salary_mode: "range", salary_period: "hour", salary_range_min: 300 as unknown as string, salary_range_max: 310 as unknown as string }))!;
    expect(p.baseSalary).toEqual({
      "@type": "MonetaryAmount",
      currency: "NOK",
      value: { "@type": "QuantitativeValue", unitText: "HOUR", minValue: 300, maxValue: 310 },
    });
  });

  it("a fixed figure, in the advert's own period", () => {
    expect(baseSalaryOf(job({ salary_fixed: "45000", salary_period: "month" }))).toMatchObject({ value: { unitText: "MONTH", value: 45000 } });
    expect(baseSalaryOf(job({ salary_fixed: "250" }))).toMatchObject({ value: { unitText: "HOUR", value: 250 } });
  });

  it("the hourly offer wins over a range, as on the page", () => {
    expect(baseSalaryOf(job({ hourly_rate_offer: 280, salary_mode: "range", salary_range_min: "300", salary_range_max: "310" }))).toMatchObject({ value: { value: 280 } });
  });

  it("no stated pay, no baseSalary", () => {
    expect(jobPosting(job())!.baseSalary).toBeUndefined();
    expect(jobPosting(job({ salary_mode: "range", salary_range_min: "300" }))!.baseSalary).toBeUndefined();
    expect(jobPosting(job({ hourly_rate_offer: 0 }))!.baseSalary).toBeUndefined();
  });

  it("names no unit for a period it cannot read", () => {
    expect(salaryUnitOf("per akkord")).toBeNull();
    expect(salaryUnitOf(null)).toBe("HOUR");
    expect(salaryUnitOf("Per hour")).toBe("HOUR");
  });
});

describe("the county", () => {
  it("is split off when the location ends with one", () => {
    expect(placeOf("Fyresdal Telemark")).toEqual({ addressLocality: "Fyresdal", addressRegion: "Telemark" });
    expect(placeOf("Ålesund, Møre og Romsdal")).toEqual({ addressLocality: "Ålesund", addressRegion: "Møre og Romsdal" });
    const p = jobPosting(job())!;
    expect((p.jobLocation as { address: Record<string, unknown> }).address).toMatchObject({ addressLocality: "Fyresdal", addressRegion: "Telemark" });
  });

  it("is never added to a plain town", () => {
    expect(placeOf("Trondheim")).toEqual({ addressLocality: "Trondheim" });
    expect(placeOf("Oslo")).toEqual({ addressLocality: "Oslo" });
    // Google for Jobs, 23 December 2026: the town is the place a search engine reads; the page keeps the wider words.
    expect(placeOf("Oslo and the surrounding areas")).toEqual({ addressLocality: "Oslo" });
    expect(placeOf("Bergen og omegn")).toEqual({ addressLocality: "Bergen" });
  });

  it("is not read from a county word in the middle of a name", () => {
    expect(placeOf("Telemark Kanal Ulefoss")).toEqual({ addressLocality: "Telemark Kanal Ulefoss" });
    expect(placeOf("Vest-Agder")).toEqual({ addressLocality: "Vest-Agder" });
    // A country is never written as a town: no place, and then no JobPosting (jobLocation is required).
    expect(placeOf(null)).toEqual({});
    expect(placeOf("Norway")).toEqual({});
    expect(jobPosting(job({ location: null }))).toBeNull();
  });
});

describe("the sharing picture", () => {
  // ORDER 953 replaced ORDER 1066's stored wide JPEG with the Glimt-look picture drawn by the site.
  it("is the site's 1200x630 Glimt picture, sized, versioned, and the page's locale", async () => {
    wanted.job = job({ image_wide_url: "https://example.invalid/wide.jpg" });
    const { generateMetadata } = await import("@/app/stilling/[slug]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "plumbers-fyresdal-telemark-am-j-2026-a398c" }) });
    const og = meta.openGraph as { images: Array<Record<string, unknown>>; locale?: string };
    expect(og.images[0]).toMatchObject({ width: 1200, height: 630, type: "image/png" });
    expect(String(og.images[0].url)).toMatch(/^https:\/\/www\.arbeidmatch\.no\/stilling\/plumbers-fyresdal-telemark-am-j-2026-a398c\/share-image\?v=[0-9a-f]{12}$/);
    expect(og.images[0].alt).toBeTruthy();
    expect(og.locale).toBe("en_GB");
    expect((meta.twitter as { images: Array<{ url: string }> }).images[0].url).toBe(og.images[0].url);
  });

  it("gets a new address when the job's pay changes", async () => {
    const { generateMetadata } = await import("@/app/stilling/[slug]/page");
    const params = { params: Promise.resolve({ slug: "plumbers-fyresdal-telemark-am-j-2026-a398c" }) };
    wanted.job = job();
    const before = ((await generateMetadata(params)).openGraph as { images: Array<{ url: string }> }).images[0].url;
    wanted.job = job({ hourly_rate_offer: 297 });
    const after = ((await generateMetadata({ params: Promise.resolve({ slug: "plumbers-fyresdal-telemark-am-j-2026-a398c" }) })).openGraph as { images: Array<{ url: string }> }).images[0].url;
    expect(after).not.toBe(before);
  });
});
