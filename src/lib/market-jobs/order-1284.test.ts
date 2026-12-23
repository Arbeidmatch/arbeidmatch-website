import { describe, expect, it } from "vitest";

import { EMPTY_FILTERS, countryOf, daysUntil, kindOf, marketFacts, matches, ownFacts, parseFilters, sortFacts, type FilterState } from "./filters";
import { indexItems, selectList, sponsoredOf, SPONSORED_MAX, type OwnRow } from "./job-index";
import { buildJobList, placeSearch } from "./job-list";
import { cityFor, distanceKm, pointOf } from "./place-points";
import { roleOnly } from "./list-item";
import type { MarketSiteCard } from "./types";
import type { PublicJob } from "@/lib/jobs-fetch";

/** ORDER 1284: country, the new groups, distance, the Recommended order and the Sponsored box. */

function card(over: Partial<MarketSiteCard> = {}): MarketSiteCard {
  return {
    id: "M-1",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "carpenter", en: "Carpenter", no: "tømrer" },
    title: "Carpenter",
    advertTitle: null,
    place: "Trondheim",
    zone: null,
    employer: "local employer",
    pay: null,
    perks: [],
    englishWorks: false,
    norwegianRequired: false,
    experienceInsteadOfCertificate: false,
    newToday: false,
    positions: 1,
    applyBy: null,
    applyByDate: null,
    postedAt: "2026-12-01T10:00:00Z",
    recruitmentOnly: false,
    county: "Trøndelag",
    ...over,
  };
}

function own(over: Partial<OwnRow> = {}): OwnRow {
  return {
    id: "o1",
    title: "Tiler",
    title_en: "Tiler",
    trade_no: "Flislegger",
    category: "Construction",
    location: "Trondheim",
    country: "Norway",
    tradeName: "Tiler",
    hourly_rate_offer: 297,
    accommodation_provided: false,
    public_requires_norwegian: false,
    public_requires_dsb: false,
    industry: "construction",
    engagement: "staffing",
    published_at: "2026-12-01T10:00:00Z",
    created_at: "2026-12-01T10:00:00Z",
    public_views: 0,
    public_likes: 0,
    public_shares: 0,
    href: "/stilling/tiler",
    image: "/x.jpg",
    rate: "297 NOK/hour",
    ...over,
  };
}

const s = (over: Partial<FilterState> = {}): FilterState => ({ ...EMPTY_FILTERS, ...over });
const NOW = Date.parse("2026-12-23T12:00:00Z");

describe("country", () => {
  it("reads ?country= and nothing else as a country", () => {
    expect(parseFilters({ country: "denmark" }).country).toBe("denmark");
    expect(parseFilters({ country: "Sweden" }).country).toBe("sweden");
    expect(parseFilters({ country: "all" }).country).toBe("all");
    expect(parseFilters({}).country).toBe("all");
  });
  it("our job's own country, market adverts in Norway, nothing said is Norway", () => {
    expect(countryOf("Denmark")).toBe("denmark");
    expect(countryOf("DK")).toBe("denmark");
    expect(countryOf("Sverige")).toBe("sweden");
    expect(countryOf(null)).toBe("norway");
    const dk = ownFacts(own({ country: "Denmark", location: "Aarhus" }), new Map(), NOW).facts;
    const no = marketFacts(card(), NOW).facts;
    expect(matches(dk, s({ country: "denmark" }))).toBe(true);
    expect(matches(no, s({ country: "denmark" }))).toBe(false);
    expect(matches(no, s({ country: "norway" }))).toBe(true);
    expect(matches(dk, s())).toBe(true);
  });
  it("a country with no job at all is counted 0, so the page draws the coming block", () => {
    const items = indexItems([own()], [card()], "en", NOW);
    expect(selectList(items, s({ country: "sweden" }), undefined, NOW)).toMatchObject({ inCountry: 0, shown: 0 });
    expect(selectList(items, s({ country: "norway", trade: ["welder"] }), undefined, NOW)).toMatchObject({ inCountry: 2, shown: 0 });
  });
});

describe("employment: FINN's engagement words", () => {
  it("maps each word, Annet to none", () => {
    expect(kindOf("Fast")).toBe("permanent");
    expect(kindOf("Vikariat")).toBe("temporary");
    expect(kindOf("Engasjement")).toBe("temporary");
    expect(kindOf("Prosjekt")).toBe("project");
    expect(kindOf("Sesong")).toBe("seasonal");
    expect(kindOf("Feriejobb")).toBe("seasonal");
    expect(kindOf("Lærling")).toBe("apprentice");
    expect(kindOf("Annet")).toBeNull();
    expect(kindOf("substitute")).toBe("temporary");
  });
  it("the advert's own word wins over the folded kind RecOS sends today", () => {
    expect(marketFacts(card({ engagement: "Prosjekt", employmentKind: "temporary" })).facts.kind).toBe("project");
    expect(marketFacts(card({ employmentKind: "seasonal" })).facts.kind).toBe("seasonal");
    expect(ownFacts(own(), new Map()).facts.kind).toBeNull();
  });
});

describe("full or part time", () => {
  it("market extent, our job's stated extent or its hours a week", () => {
    expect(marketFacts(card({ employmentExtent: "part_time" })).facts.hours).toBe("part");
    expect(marketFacts(card({ employmentExtent: "full_time" })).facts.hours).toBe("full");
    expect(ownFacts(own({ full_time: false }), new Map()).facts.hours).toBe("part");
    expect(ownFacts(own({ hours_per_week: 37.5 }), new Map()).facts.hours).toBe("full");
    expect(ownFacts(own({ hours_per_week: 20 }), new Map()).facts.hours).toBe("part");
    expect(ownFacts(own(), new Map()).facts.hours).toBeNull();
    // The older ?employment=full-time is still Full time.
    expect(parseFilters({ employment: "full-time" }).hours).toEqual(["full"]);
  });
});

describe("application deadline", () => {
  it("closes within 3 days, within a week, by the Oslo date", () => {
    expect(daysUntil("2026-12-23", NOW)).toBe(0);
    expect(daysUntil("2026-12-26", NOW)).toBe(3);
    const f = (d: string) => marketFacts(card({ applyByDate: d }), NOW).facts;
    expect(f("2026-12-26")).toMatchObject({ closes3: true, closes7: true });
    expect(f("2026-12-29")).toMatchObject({ closes3: false, closes7: true });
    expect(f("2026-12-31")).toMatchObject({ closes3: false, closes7: false });
    expect(f("2026-12-20")).toMatchObject({ closes3: false, closes7: false });
    expect(matches(f("2026-12-29"), s({ apply: ["7d"] }))).toBe(true);
    expect(matches(f("2026-12-29"), s({ apply: ["3d"] }))).toBe(false);
  });
});

describe("new today", () => {
  it("is counted from midnight in Oslo, not in UTC", () => {
    // 00:30 in Oslo on 24 December is 23:30 UTC on the 23rd.
    const now = Date.parse("2026-12-23T23:30:00Z");
    expect(marketFacts(card({ postedAt: "2026-12-23T23:10:00Z" }), now).facts.newToday).toBe(true);
    expect(marketFacts(card({ postedAt: "2026-12-23T22:59:00Z" }), now).facts.newToday).toBe(false);
    expect(parseFilters({ published: "today" }).newToday).toBe(true);
  });
});

describe("distance from the city", () => {
  it("resolves a city in the chosen country, the most populous of a name", () => {
    expect(pointOf("Trondheim")).toMatchObject({ country: "norway", county: "Trøndelag" });
    expect(cityFor("Copenhagen", "denmark")).toMatchObject({ county: "Hovedstaden" });
    expect(cityFor("Copenhagen", "norway")).toBeNull();
    expect(cityFor("Vestland", "all")).toBeNull();
  });
  it("a town 20 km away matches 25 km and not 10 km", () => {
    const trd = pointOf("Trondheim")!;
    const hom = pointOf("Hommelvik")!;
    expect(Math.round(distanceKm(trd, hom))).toBe(20);
    const jobs = [card({ id: "M-hom", place: "Hommelvik" })];
    const at = (distance: 0 | 10 | 25) => buildJobList([], jobs, s({ where: "Trondheim", distance }), "en").shown;
    expect(at(25)).toBe(1);
    expect(at(10)).toBe(0);
    expect(at(0)).toBe(0);
    expect(buildJobList([], jobs, s({ where: "Trondheim", distance: 25 }), "en").near).toMatchObject({ name: "Trondheim", county: "Trøndelag" });
  });
  it("a town the place file does not know matches only by its name", () => {
    const jobs = [card({ id: "M-x", place: "Nowhereby" })];
    expect(buildJobList([], jobs, s({ where: "Trondheim", distance: 100 }), "en").shown).toBe(0);
    expect(buildJobList([], jobs, s({ where: "Nowhereby" }), "en").shown).toBe(1);
    expect(placeSearch(s({ where: "Nowhereby", distance: 25 })).near).toBeNull();
  });
});

describe("the Recommended order and the Sponsored box", () => {
  it("our staffing jobs, then our recruitment jobs, then market adverts; newest first inside each", () => {
    const items = indexItems(
      [own({ id: "rec-new", engagement: "recruitment", published_at: "2026-12-20T00:00:00Z" }), own({ id: "staff-old", engagement: "staffing", published_at: "2026-10-01T00:00:00Z" }), own({ id: "staff-new", engagement: "staffing", published_at: "2026-12-10T00:00:00Z" })],
      [card({ id: "mkt-newest", postedAt: "2026-12-22T00:00:00Z" })],
      "en",
      NOW,
    );
    expect(sortFacts(items, "rec").map((i) => i.facts.id)).toEqual(["staff-new", "staff-old", "rec-new", "mkt-newest"]);
    expect(parseFilters({}).sort).toBe("rec");
    expect(parseFilters({ sort: "new" }).sort).toBe("new");
  });
  it("takes only paid adverts inside their days, newest purchase first, at most 3, never again in the list", () => {
    const f = (id: string, until: string | null, bought: string) => own({ id, engagement: null, featured_until: until, featured_purchased_at: bought });
    const rows = [
      f("expired", "2026-12-20T00:00:00Z", "2026-12-13T00:00:00Z"),
      f("a", "2026-12-28T00:00:00Z", "2026-12-21T00:00:00Z"),
      f("b", "2026-12-29T00:00:00Z", "2026-12-22T00:00:00Z"),
      f("c", "2026-12-27T00:00:00Z", "2026-12-20T00:00:00Z"),
      f("d", "2026-12-26T00:00:00Z", "2026-12-19T00:00:00Z"),
      f("plain", null, ""),
    ];
    const items = indexItems(rows, [], "en", NOW);
    expect(sponsoredOf(items, NOW).map((i) => i.facts.id)).toEqual(["b", "a", "c"]);
    expect(SPONSORED_MAX).toBe(3);
    const sel = selectList(items, s(), undefined, NOW);
    expect(sel.sponsored.map((e) => (e.kind === "own" ? e.job.id : ""))).toEqual(["b", "a", "c"]);
    expect(sel.entries.map((e) => (e.kind === "own" ? e.job.id : ""))).not.toContain("b");
    // The box follows the filters: a choice that leaves none draws no box.
    expect(selectList(items, s({ country: "sweden" }), undefined, NOW).sponsored).toEqual([]);
    expect(selectList(indexItems([own()], [], "en", NOW), s(), undefined, NOW).sponsored).toEqual([]);
  });
});

describe("the employer and the row", () => {
  it("our staffing is ArbeidMatch, our recruitment our network partner, a market advert a local employer", () => {
    expect(ownFacts(own({ engagement: "staffing" }), new Map()).facts.employer).toBe("arbeidmatch");
    expect(ownFacts(own({ engagement: "recruitment" }), new Map()).facts.employer).toBe("partner");
    expect(ownFacts(own({ engagement: null }), new Map()).facts.employer).toBeNull();
    expect(marketFacts(card()).facts.employer).toBe("local");
  });
  it("our job's title is the role, never the city (his rule, 23.12.2026)", () => {
    expect(roleOnly("Plasterer - Trondheim", "Trondheim")).toBe("Plasterer");
    expect(roleOnly("Electrician - Øvre Årdal", "Øvre Årdal, Vestland")).toBe("Electrician");
    expect(roleOnly("Plumbing foreman/project leader", "Oslo")).toBe("Plumbing foreman/project leader");
  });
  it("a job of ours is placed in its county through the place file", () => {
    const l = buildJobList([{ ...own({ location: "Hommelvik" }), engagement: "staffing" } as unknown as PublicJob], [], s({ county: ["trondelag"] }), "en");
    expect(l.shown).toBe(1);
  });
});
