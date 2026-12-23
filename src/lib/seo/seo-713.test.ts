import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { employmentTypeOf, jobPosting } from "@/components/seo/JobPostingJsonLd";
import { jobPageLinks, listFacets } from "@/lib/jobs-facets";
import type { PublicJob } from "@/lib/jobs-fetch";
import { marketSitemapPaths } from "@/lib/market-jobs/pure";
import type { PayPayload } from "@/lib/pay/types";
import { DESCRIPTION_MAX, TITLE_MAX, fitDescription, fitTitle } from "@/lib/seo/meta-length";
import { SITEMAP_KINDS, facetEntries, jobEntries, pageEntries, payCheckEntries, sitemapIndexXml, urlsetXml } from "@/lib/seo/sitemaps";

/** ORDER 713: job markup, sitemaps and search-result lengths. */

function job(over: Partial<PublicJob> = {}): PublicJob {
  return {
    id: "j1",
    title: "Murer - Trondheim",
    category: "Construction",
    location: "Trondheim",
    country: "NO",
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
    public_slug: "murer-trondheim-am-j-2026-f3f46",
    public_show_company: false,
    external_image_url: null,
    published_at: "2026-10-03T18:59:09.577Z",
    created_at: "2026-10-03T18:59:13.175Z",
    ...over,
  } as PublicJob;
}

describe("JobPosting", () => {
  it("carries every field Google requires", () => {
    const p = jobPosting(job())!;
    for (const key of ["title", "description", "datePosted", "hiringOrganization", "jobLocation"]) expect(p[key], key).toBeTruthy();
    expect((p.hiringOrganization as { name: string }).name).toBeTruthy();
    expect((p.jobLocation as { address: { addressCountry: string } }).address.addressCountry).toBe("NO");
    expect(String(p.url)).toMatch(/^https:\/\/www\.arbeidmatch\.no\/stilling\//);
    expect(p.directApply).toBe(false);
  });

  it("states no pay and no kind of employment the advert does not give", () => {
    const p = jobPosting(job())!;
    expect(p).not.toHaveProperty("baseSalary");
    expect(p).not.toHaveProperty("employmentType");
    expect(p).not.toHaveProperty("validThrough");
  });

  it("gives the advert's own pay and contract when it states them", () => {
    const p = jobPosting(job({ hourly_rate_offer: 297, employment_type: "temporary" } as Partial<PublicJob>))!;
    expect(p.baseSalary).toMatchObject({ currency: "NOK", value: { unitText: "HOUR", value: 297 } });
    expect(p.employmentType).toBe("TEMPORARY");
  });

  it("never turns a permanent contract into a full-time claim", () => {
    expect(employmentTypeOf("permanent")).toBeNull();
    expect(employmentTypeOf("fast")).toBeNull();
    expect(employmentTypeOf(null)).toBeNull();
    expect(employmentTypeOf("midlertidig")).toBe("TEMPORARY");
  });

  it("uses the advert's own text as the description on the advert page", () => {
    const p = jobPosting({ ...job(), description_html: "<p>Murerarbeid i Trondheim.</p>" } as PublicJob)!;
    expect(p.description).toBe("<p>Murerarbeid i Trondheim.</p>");
  });

  it("has no page and no markup without a public address", () => {
    expect(jobPosting(job({ public_slug: null }))).toBeNull();
  });

  it("is drawn on the advert page only, never on a list page", () => {
    const listing = readFileSync(join(process.cwd(), "src/components/jobs/JobsListing.tsx"), "utf8");
    expect(listing).not.toContain("<JobPostingJsonLd");
    const advert = readFileSync(join(process.cwd(), "src/app/stilling/[slug]/page.tsx"), "utf8");
    // 23 December 2026, his decision: the structured data carries the whole English advert; the page keeps the opening (ORDER 1285).
    expect(advert).toContain("<JobPostingJsonLd jobs={[ldJob]} />");
    expect(advert).toContain("const ldJob: PublicJobDetail = { ...job, description_html: wholeEnglishAdvert(job.description_html) || openingHtml };");
    // Never a Googlebot-only answer: the page does not read the user agent.
    expect(advert).not.toMatch(/from "next\/headers"|user-agent/i);
  });
});

describe("sitemaps", () => {
  it("lists only the open market jobs, never a closed or test one", () => {
    const paths = marketSitemapPaths({
      privateTest: false,
      staff: false,
      jobs: [
        { id: "M-1", state: "open", privateTest: false },
        { id: "M-2", state: "closed", privateTest: false },
        { id: "M-3", state: "open", privateTest: true },
      ],
    });
    expect(paths).toEqual(["/jobs/m/M-1"]);
  });

  it("dates each job by the day it was posted and skips one without a page", () => {
    const entries = jobEntries([job(), job({ id: "j2", public_slug: null })], [{ path: "/jobs/m/M-1", postedAt: "2026-12-01T08:00:00Z" }]);
    expect(entries.map((e) => e.url)).toEqual([
      "https://www.arbeidmatch.no/stilling/murer-trondheim-am-j-2026-f3f46",
      "https://www.arbeidmatch.no/jobs/m/M-1",
    ]);
    expect((entries[0].lastModified as Date).toISOString()).toBe("2026-10-03T18:59:09.577Z");
    expect((entries[1].lastModified as Date).toISOString()).toBe("2026-12-01T08:00:00.000Z");
  });

  it("puts town pages in the towns file and every other list page in the trades file", async () => {
    const facets = [
      { kind: "trade", slug: "bricklayer", trade: "Bricklayer" },
      { kind: "town", slug: "trondheim", town: "Trondheim" },
      { kind: "trade-town", slug: "bricklayer/trondheim", trade: "Bricklayer", town: "Trondheim" },
    ] as Awaited<ReturnType<typeof listFacets>>;
    expect(facetEntries(facets, [], "towns").map((e) => e.url)).toEqual(["https://www.arbeidmatch.no/jobs/trondheim"]);
    expect(facetEntries(facets, [], "trades").map((e) => e.url)).toEqual([
      "https://www.arbeidmatch.no/jobs/bricklayer",
      "https://www.arbeidmatch.no/jobs/bricklayer/trondheim",
    ]);
  });

  it("the pages file holds no job and no job list but /jobs itself", () => {
    const urls = pageEntries().map((e) => e.url.replace("https://www.arbeidmatch.no", ""));
    expect(urls).toContain("/jobs");
    expect(urls).toContain("/for-candidates/questions");
    expect(urls.filter((u) => u.startsWith("/stilling/") || u.startsWith("/jobs/"))).toEqual([]);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("the index names the four files, the lists by their newest entry and the jobs file by the request", () => {
    const xml = sitemapIndexXml(SITEMAP_KINDS.map((kind) => ({ kind, entries: kind === "pages" ? pageEntries() : kind === "jobs" ? jobEntries([job()], []) : [] })));
    for (const kind of SITEMAP_KINDS) expect(xml).toContain(`<loc>https://www.arbeidmatch.no/sitemaps/${kind}.xml</loc>`);
    // The pages file carries its newest entry: the policies changed on 18 December 2026 (security page, AI Act, transparency).
    expect(xml).toContain("pages.xml</loc><lastmod>2026-12-18T00:00:00.000Z</lastmod>");
    // A job that closes changes the jobs file without any posting date moving.
    expect(xml).toMatch(new RegExp("jobs.xml</loc><lastmod>" + new Date().toISOString().slice(0, 10)));
  });

  it("escapes what XML cannot hold", () => {
    expect(urlsetXml([{ url: "https://www.arbeidmatch.no/a?b=1&c=2" }])).toContain("<loc>https://www.arbeidmatch.no/a?b=1&amp;c=2</loc>");
  });
});

describe("job page links", () => {
  it("leads to its trade page, its town page and three other open adverts, same trade first", () => {
    const facets = [
      { kind: "trade", slug: "bricklayer", trade: "Bricklayer" },
      { kind: "town", slug: "trondheim", town: "Trondheim" },
    ] as Awaited<ReturnType<typeof listFacets>>;
    const board = [
      job(),
      job({ id: "j2", title: "Tømrer - Bergen", location: "Bergen", public_slug: "a", published_at: "2026-11-30T00:00:00Z" }),
      job({ id: "j3", title: "Murer - Oslo", location: "Oslo", public_slug: "b", published_at: "2026-10-01T00:00:00Z" }),
      job({ id: "j4", title: "Flislegger - Trondheim", location: "Trondheim", public_slug: "c", published_at: "2026-10-02T00:00:00Z" }),
      job({ id: "j5", title: "Maler - Bergen", location: "Bergen", public_slug: "d", published_at: "2026-09-01T00:00:00Z" }),
    ];
    const links = jobPageLinks(board[0], facets, board);
    expect(links.trade?.href).toBe("/jobs/bricklayer");
    expect(links.town?.href).toBe("/jobs/trondheim");
    expect(links.related.map((j) => j.id)).toEqual(["j3", "j4", "j2"]);
  });
});

describe("search-result lengths", () => {
  it("keeps a title that fits and drops the brand from one that does not", () => {
    expect(fitTitle("Murer in Trondheim | ArbeidMatch")).toBe("Murer in Trondheim | ArbeidMatch");
    expect(fitTitle("Car mechanics (Norway, multiple locations) in Strømmen | ArbeidMatch")).toBe("Car mechanics (Norway, multiple locations) in Strømmen");
    const long = fitTitle("The Complete Registration Checklist for EU/EEA Workers Starting in Norway | ArbeidMatch");
    expect(long.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(long).toBe("The Complete Registration Checklist for EU/EEA Workers");
  });

  it("cuts a long description at a sentence, never past 160", () => {
    const d = fitDescription(
      "ArbeidMatch er ikke en konkurrent, vi er din sourcing-partner. Få tilgang til pre-screene EU/EEA-kandidater for dine kunder. Vi konkurrerer ikke med deg. Vi hjelper deg å vokse.",
    );
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(d.endsWith(".")).toBe(true);
  });
});

describe("the shared text of an advert (12 December 2026)", () => {
  it("is the advert's own opening, before its lists", async () => {
    const { advertOpening } = await import("./meta-length");
    expect(advertOpening("We are looking for 6 plumbers for a project in Fyresdal, Telemark. Start 15-16 January 2027.\n\nThe employer offers:\n- Permanent employment")).toBe(
      "We are looking for 6 plumbers for a project in Fyresdal, Telemark. Start 15-16 January 2027.",
    );
    expect(advertOpening("**Flislegger** in Trondheim\nlong project\n- item")).toBe("Flislegger in Trondheim long project");
    expect(advertOpening("The employer offers:\n- a")).toBe("");
    expect(advertOpening(null)).toBe("");
  });
});

// ORDER 1126: the pay check is in the sitemap only while it is public.
describe("pay check in the sitemap (ORDER 1126)", () => {
  const p = (privateTest: boolean, trades = [{ key: "tiler" }, { key: "carpenter_skilled" }]) => ({ ok: true, privateTest, trades }) as unknown as PayPayload;
  it("lists /info-salary and each trade while public", () => {
    expect(payCheckEntries(p(false)).map((e) => e.url)).toEqual([
      "https://www.arbeidmatch.no/info-salary",
      "https://www.arbeidmatch.no/info-salary/tiler",
      "https://www.arbeidmatch.no/info-salary/carpenter-skilled",
    ]);
  });
  it("lists nothing when private, empty or unanswered", () => {
    expect(payCheckEntries(p(true))).toEqual([]);
    expect(payCheckEntries(p(false, []))).toEqual([]);
    expect(payCheckEntries(null)).toEqual([]);
  });
});
