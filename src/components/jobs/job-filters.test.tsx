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
  it("draws the mockup's groups in its order, with a number beside each option", () => {
    const html = render({});
    const order = ["Trade", "Where", "Language", "Positions"].map((g) => html.indexOf(`<span>${g}</span>`));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // 8 December 2026: the pay filter is not offered.
    expect(html).not.toContain("<span>Pay</span>");
    expect(html).toContain("Clear all");
    expect(html).toMatch(/<span>Narvik<\/span><em>1<\/em>/);
    expect(html).toContain("2 jobs");
    expect(html).toContain("Get new jobs by e-mail");
    // No job asks for experience instead of a certificate: the group is not offered.
    expect(html).not.toContain("Qualification");
  });

  it("shows only the chosen town's jobs, with its chip", () => {
    const html = render({ town: "bergen" });
    expect(html).toContain("1 job<");
    expect(html).toContain('aria-label="Remove Bergen"');
    expect(html).not.toContain("Industrial mechanic");
  });

  it("says when nothing matches, and the old ?english=1 still filters", () => {
    expect(render({ trade: "welder", language: "english" })).toContain("No job matches these filters");
    expect(render({ english: "1" })).toContain("Remove English works");
  });

  it("follows the page's language", () => {
    const no = render({}, "no");
    expect(no).toContain("Fjern alle");
    expect(no).toContain("Få nye jobber på e-post");
    const ro = render({}, "ro");
    expect(ro).toContain("Șterge tot");
    expect(ro).toContain("Sortare");
  });

  it("keeps the other choices in the search form", () => {
    const html = render({ trade: "welder", sort: "pos" });
    expect(html).toContain('<input type="hidden" name="trade" value="welder"/>');
    expect(html).toContain('<input type="hidden" name="sort" value="pos"/>');
    expect(EMPTY_FILTERS.agreed).toBe(true);
  });
});
