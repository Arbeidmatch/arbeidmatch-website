import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./JobEngagement", () => ({ JobShareButton: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

import { JobsListing } from "./JobsListing";
import { EMPTY_FILTERS, parseFilters } from "@/lib/market-jobs/filters";
import { buildJobList } from "@/lib/market-jobs/job-list";
import type { MarketSiteCard } from "@/lib/market-jobs/types";

const card = (over: Partial<MarketSiteCard>): MarketSiteCard => ({
  id: "M-1",
  kind: "market",
  state: "open",
  privateTest: true,
  trade: { key: "mechanic", en: "Mechanic", no: "mekaniker" },
  title: "Industrial mechanic",
  place: "Narvik",
  zone: null,
  employer: "local employer",
  pay: null,
  perks: [],
  englishWorks: true,
  experienceInsteadOfCertificate: false,
  newToday: false,
  positions: 2,
  applyBy: null,
  postedAt: "2026-12-01T00:00:00Z",
  recruitmentOnly: false,
  county: "Nordland",
  ...over,
});
const JOBS = [card({}), card({ id: "M-2", trade: { key: "welder", en: "Welder", no: "sveiser" }, title: "Welder", place: "Bergen", county: "Vestland", englishWorks: false, positions: 1 })];

function render(query: Record<string, string>, lang: "en" | "no" | "ro" = "en") {
  const state = parseFilters(query);
  return renderToStaticMarkup(
    <JobsListing ok heading="Jobs" lede="" list={buildJobList([], JOBS, state, lang)} state={state} path="/jobs" lang={lang} withMarket />,
  );
}

describe("ORDER 689: the list with the filter column", () => {
  it("draws the groups in the order of the approved look B (ORDER 1284), with a number beside each option", () => {
    const html = render({});
    const order = ["Country", "Trade", "County", "Distance from the city", "Employer", "Language", "Positions"].map((g) => html.indexOf(`<h2>${g}</h2>`));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // 8 December 2026: the pay filter is not offered.
    expect(html).not.toContain("<h2>Pay</h2>");
    expect(html).toMatch(/<span>Nordland<\/span><em>1<\/em>/);
    expect(html).toContain("2 results");
    expect(html).toContain("Choose your job alerts");
    // No job asks for experience instead of a certificate: the group is not offered.
    expect(html).not.toContain("<h2>Qualification</h2>");
    // The countries are always there; every other option has a job behind it.
    for (const c of ["All countries", "Norway", "Denmark", "Sweden"]) expect(html).toContain(`<span>${c}</span>`);
    expect(html).not.toMatch(/<em>0<\/em>/);
  });

  it("shows only the chosen town's jobs, with its chip", () => {
    const html = render({ town: "bergen" });
    expect(html).toContain("1 result ·");
    expect(html).toContain('aria-label="Remove Bergen"');
    expect(html).not.toContain("Industrial mechanic");
  });

  it("says when nothing matches, and the old ?english=1 still filters", () => {
    expect(render({ trade: "welder", language: "english" })).toContain("No job matches these filters");
    expect(render({ english: "1" })).toContain("Remove English works");
  });

  it("follows the page's language", () => {
    const no = render({}, "no");
    expect(no).toContain("Alle land");
    expect(no).toContain("Velg jobbvarsler");
    const ro = render({}, "ro");
    expect(ro).toContain("Toate țările");
    expect(ro).toContain("Sortare");
  });

  it("keeps the other choices in the search form", () => {
    const html = render({ trade: "welder", sort: "pos" });
    expect(html).toContain('<input type="hidden" name="trade" value="welder"/>');
    expect(html).toContain('<input type="hidden" name="sort" value="pos"/>');
    expect(EMPTY_FILTERS.agreed).toBe(true);
  });
});

describe("ORDER 1284: country, title and the coming block", () => {
  it("the title follows the country on /jobs, and the search bar and the rail say the same country", () => {
    const state = parseFilters({ country: "norway" });
    const html = renderToStaticMarkup(<JobsListing ok heading="Jobs" lede="" list={buildJobList([], JOBS, state, "en")} state={state} path="/jobs" lang="en" withMarket countryTitle />);
    expect(html).toContain("Jobs in Norway for skilled trades");
    expect(html).toMatch(/<option value="norway" selected="">Norway<\/option>/);
    expect(html).toMatch(/<input type="radio" name="jb-country" checked=""\/><span>Norway<\/span>/);
    // One country chosen: no flags on the rows.
    expect(html).not.toContain('class="jb-flag"');
  });
  it("All countries says Scandinavia and draws each row's flag beside the place", () => {
    const html = renderToStaticMarkup(<JobsListing ok heading="Jobs" lede="" list={buildJobList([], JOBS, EMPTY_FILTERS, "en")} state={EMPTY_FILTERS} path="/jobs" lang="en" withMarket countryTitle />);
    expect(html).toContain("Jobs in Scandinavia for skilled trades");
    expect(html).toContain('class="jb-flag" viewBox="0 0 22 16" role="img" aria-label="Norway"');
  });
  it("a country with no open job draws the coming block, no list and no pages; a country whose filters leave none draws no jobs match", () => {
    const dk = parseFilters({ country: "denmark" });
    const html = renderToStaticMarkup(<JobsListing ok heading="Jobs" lede="" list={buildJobList([], JOBS, dk, "en")} state={dk} path="/jobs" lang="en" withMarket countryTitle />);
    expect(html).toContain("Jobs in Denmark are coming");
    expect(html).not.toContain("jf-pager");
    expect(html).not.toContain("No job matches these filters");
    const none = parseFilters({ country: "norway", trade: "welder", language: "english" });
    const out = renderToStaticMarkup(<JobsListing ok heading="Jobs" lede="" list={buildJobList([], JOBS, none, "en")} state={none} path="/jobs" lang="en" withMarket countryTitle />);
    expect(out).toContain("No job matches these filters");
    expect(out).not.toContain("are coming");
  });
  it("the search bar has four parts: trade, City, country and Search", () => {
    const html = render({});
    expect(html).toContain('placeholder="Trade, e.g. welder"');
    expect(html).toContain('placeholder="City"');
    expect(html).toContain('<select name="country"');
    expect(html).not.toContain("City or county");
  });
});
