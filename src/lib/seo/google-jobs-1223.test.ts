import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { hiringOrganizationOf, jobPosting, validThroughOf } from "@/components/seo/JobPostingJsonLd";
import type { FirmAdvert } from "@/lib/firm-adverts/board";
import type { PublicJob } from "@/lib/jobs-fetch";
import { descriptionOf, employmentTypesOf, firmJobPosting, salaryOf } from "@/lib/seo/firm-job-posting";
import { ldJson, osloEndOfDay, placeOf } from "@/lib/seo/job-posting-shared";

/** Google for Jobs on every real job, the owner's yes of 23 December 2026. */

function own(over: Record<string, unknown> = {}): PublicJob {
  return {
    id: "j1",
    title: "Plumber Oslo",
    title_en: "Plumber Oslo",
    category: "Plumbing",
    location: "Oslo",
    country: "Norway",
    public_slug: "plumber-oslo-am-j-2026-a1",
    published_at: "2026-12-13T10:00:00.000Z",
    created_at: "2026-12-01T10:00:00.000Z",
    ...over,
  } as unknown as PublicJob;
}

function firm(content: Record<string, unknown> = {}, over: Partial<FirmAdvert> = {}): FirmAdvert {
  return {
    id: "f1",
    slug: "tomrer-bergen-1",
    package: "synlig",
    publishedAt: "2026-12-20T08:00:00.000Z",
    liveUntil: "2027-01-19T08:00:00.000Z",
    firm: "Bygg Test AS",
    homepage: "https://example.invalid",
    content: {
      format: "firm-advert-v2",
      number: "A-100",
      title: "Tømrer",
      desc: "Vi bygger boliger.\n\nGode kolleger.",
      tasks: "Forskaling og montering.",
      city: "Bergen",
      apply: ["Ekstern lenke"],
      applyLink: "https://example.invalid/apply",
      ...content,
    },
    ...over,
  };
}

describe("validThrough", () => {
  it("is the end of the deadline day in Oslo, winter and summer", () => {
    expect(osloEndOfDay("2027-01-05")).toBe("2027-01-05T23:59:59+01:00");
    expect(osloEndOfDay("2027-07-05")).toBe("2027-07-05T23:59:59+02:00");
  });
  it("is absent for a rolling deadline or none", () => {
    expect(osloEndOfDay(null)).toBeNull();
    expect(osloEndOfDay("as soon as possible")).toBeNull();
    expect(validThroughOf(own({ application_deadline: "2027-01-05", apply_asap: true }))).toBeNull();
    expect(jobPosting(own({ application_deadline: "2027-01-05" }))!.validThrough).toBe("2027-01-05T23:59:59+01:00");
    expect(jobPosting(own())!.validThrough).toBeUndefined();
  });
});

describe("our own jobs", () => {
  it("name ArbeidMatch only when it employs, and an unnamed client as confidential", () => {
    expect(hiringOrganizationOf(own({ engagement: "staffing", employer_kind: "us" })).name).toBe("ArbeidMatch Norge AS");
    expect(hiringOrganizationOf(own({ engagement: "recruitment", employer_kind: "client_unnamed", employer_label: "Network partner" }))).toEqual({ "@type": "Organization", name: "confidential" });
    expect(hiringOrganizationOf(own({ engagement: "recruitment" })).name).toBe("confidential");
    // The advert page's row: engagement_model only, no engagement or employer_kind (live, 23.12.2026).
    expect(hiringOrganizationOf(own({ engagement_model: "recruitment" })).name).toBe("confidential");
    expect(hiringOrganizationOf(own({ engagement_model: "staffing" })).name).toBe("ArbeidMatch Norge AS");
    expect(hiringOrganizationOf(own({ engagement: "recruitment", employer_kind: "client_named", employer_label: "Client AS" })).name).toBe("Client AS");
    // Codex review: staffing wins over an unnamed client; a named client with no label stays confidential.
    expect(hiringOrganizationOf(own({ engagement: "staffing", employer_kind: "client_unnamed" })).name).toBe("ArbeidMatch Norge AS");
    expect(hiringOrganizationOf(own({ engagement: "recruitment", employer_kind: "client_named", employer_label: " " })).name).toBe("confidential");
  });
  it("are not marked up without a publication day, and the day is Oslo's", () => {
    expect(jobPosting(own({ published_at: null, created_at: null }))).toBeNull();
    expect(jobPosting(own({ published_at: "2026-12-19T23:30:00.000Z" }))!.datePosted).toBe("2026-12-20");
  });
  it("carry the title the page shows, without the city", () => {
    expect(jobPosting(own())!.title).toBe("Plumber");
  });
  it("read the town out of 'and the surrounding areas'", () => {
    const loc = jobPosting(own({ location: "Oslo and the surrounding areas" }))!.jobLocation as { address: Record<string, unknown> };
    expect(loc.address).toEqual({ "@type": "PostalAddress", addressLocality: "Oslo", addressCountry: "NO" });
  });
  it("say full or part time only when the ATS does", () => {
    expect(jobPosting(own({ full_time: true }))!.employmentType).toBe("FULL_TIME");
    expect(jobPosting(own({ employment_type: "temporary", full_time: false }))!.employmentType).toEqual(["TEMPORARY", "PART_TIME"]);
    expect(jobPosting(own({ employment_type: "permanent" }))!.employmentType).toBeUndefined();
  });
  it("a county alone is a region, Oslo stays a town", () => {
    expect(placeOf("Telemark")).toEqual({ addressRegion: "Telemark" });
    expect(placeOf("Oslo")).toEqual({ addressLocality: "Oslo" });
  });
});

describe("a firm's advert", () => {
  it("is a complete JobPosting with the firm named and the full text", () => {
    const p = firmJobPosting(firm({ type: "Vikariat", extent: "Heltid", payKind: "Spenn", pay1: "300", pay2: "340", per: "time", deadline: "Dato", deadlineDate: "2027-01-10", postcode: "5003", street: "Strandgaten 1", count: 2 }))!;
    expect(p).toMatchObject({
      "@type": "JobPosting",
      title: "Tømrer",
      url: "https://www.arbeidmatch.no/jobb/tomrer-bergen-1",
      datePosted: "2026-12-20",
      validThrough: "2027-01-10T23:59:59+01:00",
      hiringOrganization: { name: "Bygg Test AS", sameAs: "https://example.invalid" },
      employmentType: ["TEMPORARY", "FULL_TIME"],
      totalJobOpenings: 2,
      baseSalary: { currency: "NOK", value: { unitText: "HOUR", minValue: 300, maxValue: 340 } },
    });
    expect((p.jobLocation as { address: Record<string, unknown> }).address).toEqual({
      "@type": "PostalAddress",
      addressLocality: "Bergen",
      postalCode: "5003",
      streetAddress: "Strandgaten 1",
      addressCountry: "NO",
    });
    expect(p.description).toBe("<h2>Om jobben</h2><p>Vi bygger boliger.</p><p>Gode kolleger.</p><h2>Arbeidsoppgaver</h2><p>Forskaling og montering.</p>");
  });
  it("expires when the advert comes down if that is before the deadline, or with no deadline", () => {
    expect(firmJobPosting(firm({ deadline: "Dato", deadlineDate: "2027-03-01" }))!.validThrough).toBe("2027-01-19T08:00:00.000Z");
    expect(firmJobPosting(firm({ deadline: "Snarest" }))!.validThrough).toBe("2027-01-19T08:00:00.000Z");
  });
  it("lists every work place, street only for one", () => {
    const p = firmJobPosting(firm({ places: ["Bergen", { name: "Voss" }], street: "Strandgaten 1" }))!;
    expect(Array.isArray(p.jobLocation)).toBe(true);
    expect(JSON.stringify(p.jobLocation)).not.toContain("Strandgaten");
  });
  it("is none without a way to apply, a place, a publication day or the firm", () => {
    expect(firmJobPosting(firm({ applyLink: "" }))).toBeNull();
    expect(firmJobPosting(firm({ city: "" }))).toBeNull();
    expect(firmJobPosting(firm({}, { publishedAt: null }))).toBeNull();
    expect(firmJobPosting(firm({}, { firm: "" }))).toBeNull();
    expect(firmJobPosting(firm())!.directApply).toBeUndefined();
  });
  it("states no pay without a unit, and no hours for Fast stilling alone", () => {
    expect(salaryOf({ payKind: "Fast lønn", pay0: "45 000" })).toBeNull();
    expect(salaryOf({ payKind: "Fast lønn", pay0: "45 000", per: "måned" })).toMatchObject({ value: { unitText: "MONTH", value: 45000 } });
    expect(salaryOf({ payKind: "Spenn", pay1: "300", per: "time" })).toBeNull();
    expect(employmentTypesOf({ type: "Fast stilling" })).toEqual([]);
    expect(employmentTypesOf({ type: "Lærling", extent: "Deltid" })).toEqual(["PART_TIME"]);
  });
  it("escapes the firm's words, and the script cannot be closed from a field", () => {
    expect(descriptionOf({ desc: "<b>hi</b> & bye" })).toBe("<h2>Om jobben</h2><p>&lt;b&gt;hi&lt;/b&gt; &amp; bye</p>");
    expect(ldJson({ d: "</script><script>x" })).not.toContain("</script>");
  });
});

describe("the whole advert for Google (23 December 2026)", () => {
  it("is the English half, whole and uncut, in the JobPosting; market jobs carry none", async () => {
    const { wholeEnglishAdvert } = await import("@/lib/job-detail/advert-split");
    const html = "<h2>Norsk versjon</h2><p>Vi søker flislegger.</p><h2>English version</h2><p>We are looking for tilers in Trondheim.</p><h2>The employer offers</h2><ul><li>Permanent employment</li><li>Housing</li></ul>";
    const whole = wholeEnglishAdvert(html);
    expect(whole).toContain("Housing");
    expect(whole).not.toContain("flislegger");
    expect(jobPosting(own({ description_html: whole }))!.description).toBe(whole);
    const market = readFileSync("src/app/jobs/m/[id]/page.tsx", "utf8");
    expect(market).not.toContain("JobPosting");
  });
  it("keeps a plain-text advert and every line break whole, once", async () => {
    const { wholeEnglishAdvert } = await import("@/lib/job-detail/advert-split");
    const plain = "We are looking for tilers. Long project in Trondheim with many details that run past two hundred and forty characters, so a cut would show. Housing is provided by the employer near the site. Start in January 2027.";
    expect(wholeEnglishAdvert(plain)).toBe(plain);
    const lines = "<p>One<br>Two<br>Three<br>Four</p>";
    expect(wholeEnglishAdvert(lines)).toBe(lines);
    expect(wholeEnglishAdvert(null)).toBe("");
  });
});

describe("/vi-soker", () => {
  it("carries no JobPosting: it recruits continuously, with no single opening", () => {
    const page = readFileSync("src/app/vi-soker/[slug]/page.tsx", "utf8");
    expect(page).not.toMatch(/"@type":\s*"JobPosting"/);
    expect(page).not.toContain("application/ld+json");
  });
});
