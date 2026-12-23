import { describe, expect, it } from "vitest";

import {
  EMPTY_FILTERS,
  agreedCount,
  convertPay,
  filterOptions,
  filtersHref,
  filtersQuery,
  marketFacts,
  matches,
  optionCount,
  paginate,
  parseFilters,
  payMatches,
  searchMatches,
  sortFacts,
  type FilterState,
  type JobFacts,
} from "./filters";
import { buildJobList, newsletterHref } from "./job-list";
import type { MarketSiteCard } from "./types";
import type { PublicJob } from "@/lib/jobs-fetch";

function card(over: Partial<MarketSiteCard> = {}): MarketSiteCard {
  return {
    id: "M-1",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "mechanic", en: "Mechanic", no: "mekaniker" },
    title: "Industrial mechanic",
    advertTitle: null,
    place: "Narvik",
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
    county: "Nordland",
    ...over,
  };
}

/** The six jobs of the approved mockup, with the facts it drew for them. */
const JOBS: MarketSiteCard[] = [
  card({ id: "M-449", trade: { key: "welder", en: "Welder", no: "sveiser" }, title: "Welder", place: "Drammen", county: "Buskerud", norwegianRequired: true, applyByDate: "2026-12-01", positions: 1, postedAt: "2026-11-20T00:00:00Z", employmentKind: "permanent", employmentExtent: "full_time" }),
  card({ id: "M-561", trade: { key: "carpenter", en: "Carpenter", no: "tømrer" }, title: "Carpenter", place: "Ringerike", county: "Buskerud", norwegianRequired: true, applyAsap: true, positions: 3, postedAt: "2026-11-21T00:00:00Z", employmentKind: "temporary", housingMentioned: true }),
  card({ id: "M-693", place: "Vågan", county: "Nordland", norwegianRequired: true, experienceInsteadOfCertificate: true, applyAsap: true, positions: 1, postedAt: "2026-11-22T00:00:00Z", employmentKind: "seasonal" }),
  card({ id: "M-710", title: "Mechanical Shift Technician", place: "Narvik", county: "Nordland", englishWorks: true, applyByDate: "2027-01-05", positions: 13, postedAt: "2026-11-23T00:00:00Z", words: "shift technician turbines offshore" }),
  card({ id: "M-766", place: "Bergen", county: "Vestland", norwegianRequired: true, experienceInsteadOfCertificate: true, applyByDate: "2027-01-03", positions: 4, postedAt: "2026-11-24T00:00:00Z", pay: "703 779-760 077 NOK/year", payMin: 703779, payMax: 760077, payUnit: "year" }),
  card({ id: "M-504", trade: { key: "electrician", en: "Electrician", no: "elektriker" }, title: "Skilled electrician", place: "Ålesund", county: "Møre og Romsdal", experienceInsteadOfCertificate: true, applyByDate: "2026-12-18", positions: 2, postedAt: "2026-11-25T00:00:00Z" }),
];
const FACTS: JobFacts[] = JOBS.map((c) => marketFacts(c).facts);
const s = (over: Partial<FilterState> = {}): FilterState => ({ ...EMPTY_FILTERS, ...over });
const ids = (state: FilterState) => FACTS.filter((f) => matches(f, state)).map((f) => f.id);

describe("ORDER 689: each filter alone", () => {
  it("trade", () => expect(ids(s({ trade: ["mechanic"] }))).toEqual(["M-693", "M-710", "M-766"]));
  it("a town", () => expect(ids(s({ town: ["narvik"] }))).toEqual(["M-710"]));
  it("a county takes all its towns", () => expect(ids(s({ county: ["nordland"] }))).toEqual(["M-693", "M-710"]));
  it("a county and a town elsewhere", () => expect(ids(s({ county: ["buskerud"], town: ["bergen"] }))).toEqual(["M-449", "M-561", "M-766"]));
  it("language", () => {
    expect(ids(s({ language: ["english"] }))).toEqual(["M-710"]);
    expect(ids(s({ language: ["norwegian"] }))).toEqual(["M-449", "M-561", "M-693", "M-766"]);
  });
  it("qualification", () => expect(ids(s({ qual: ["experience"] }))).toEqual(["M-693", "M-766", "M-504"]));
  it("employment: permanent, temporary, seasonal (ORDER 1284: apart), full time, housing", () => {
    expect(ids(s({ kind: ["permanent"] }))).toEqual(["M-449"]);
    expect(ids(s({ kind: ["temporary"] }))).toEqual(["M-561"]);
    expect(ids(s({ kind: ["seasonal"] }))).toEqual(["M-693"]);
    // The older ?employment=temporary keeps meaning temporary or seasonal.
    expect(ids(parseFilters({ employment: "temporary" }))).toEqual(["M-561", "M-693"]);
    expect(ids(s({ hours: ["full"] }))).toEqual(["M-449"]);
    expect(ids(s({ housing: true }))).toEqual(["M-561"]);
  });
  it("apply by", () => {
    expect(ids(s({ apply: ["date"] }))).toEqual(["M-449", "M-710", "M-766", "M-504"]);
    expect(ids(s({ apply: ["asap"] }))).toEqual(["M-561", "M-693"]);
  });
  it("more than one position", () => expect(ids(s({ many: true }))).toEqual(["M-561", "M-710", "M-766", "M-504"]));
});

describe("filters combined", () => {
  it("groups are all-of, options in a group either-or", () => {
    expect(ids(s({ trade: ["mechanic", "welder"], county: ["nordland"] }))).toEqual(["M-693", "M-710"]);
    expect(ids(s({ trade: ["mechanic"], language: ["norwegian"], many: true }))).toEqual(["M-766"]);
    expect(ids(s({ trade: ["electrician"], language: ["english"] }))).toEqual([]);
  });
});

describe("the number beside each option", () => {
  it("counts with the other groups as they are, its own group left out", () => {
    const state = s({ trade: ["mechanic"], county: ["nordland"] });
    // The mockup's phone sheet: Mechanic + Nordland gives Buskerud 0, Nordland 2, Narvik 1, Vågan 1, Vestland 1.
    expect(optionCount(FACTS, state, "place", "county:buskerud")).toBe(0);
    expect(optionCount(FACTS, state, "place", "county:nordland")).toBe(2);
    expect(optionCount(FACTS, state, "place", "narvik")).toBe(1);
    expect(optionCount(FACTS, state, "place", "vagan")).toBe(1);
    expect(optionCount(FACTS, state, "place", "county:vestland")).toBe(1);
    // In the trade group the chosen county narrows, the chosen trade does not.
    expect(optionCount(FACTS, state, "trade", "mechanic")).toBe(2);
    expect(optionCount(FACTS, state, "trade", "welder")).toBe(0);
  });

  it("each count is the length of the list the option gives when it is the group's only choice", () => {
    const state = s({ language: ["norwegian"], many: true });
    for (const t of ["mechanic", "carpenter", "welder", "electrician"]) {
      expect(optionCount(FACTS, state, "trade", t)).toBe(ids({ ...state, trade: [t] }).length);
    }
  });

  it("counts the jobs kept only by the 'pay agreed' tick", () => {
    expect(agreedCount(FACTS, s({ from: 600000 }))).toBe(5);
    expect(agreedCount(FACTS, s({ from: 600000, trade: ["welder"] }))).toBe(1);
  });
});

describe("pay is a range compared in the unit chosen", () => {
  const year = { payMin: 703779, payMax: 760077, payUnit: "year" as const };
  it("converts with a full-time year of 1950 hours and 12 months", () => {
    expect(convertPay(1950 * 300, "year", "hour")).toBe(300);
    expect(convertPay(50000, "month", "year")).toBe(600000);
    expect(convertPay(300, "hour", "month")).toBe(48750);
  });
  it("per year", () => {
    expect(payMatches(year, s({ unit: "year", from: 700000, to: 800000 }))).toBe(true);
    expect(payMatches(year, s({ unit: "year", from: 770000 }))).toBe(false);
    expect(payMatches(year, s({ unit: "year", to: 700000 }))).toBe(false);
  });
  it("per month", () => {
    expect(payMatches(year, s({ unit: "month", from: 60000, to: 62000 }))).toBe(true);
    expect(payMatches(year, s({ unit: "month", from: 64000 }))).toBe(false);
  });
  it("per hour", () => {
    expect(payMatches(year, s({ unit: "hour", from: 380, to: 400 }))).toBe(true);
    expect(payMatches(year, s({ unit: "hour", from: 400 }))).toBe(false);
    expect(payMatches({ payMin: 300, payMax: 350, payUnit: "hour" }, s({ unit: "year", from: 600000, to: 650000 }))).toBe(true);
  });
  it("a job without a stated sum stays only with 'agreed' ticked; no range keeps everything", () => {
    const none = { payMin: null, payMax: null, payUnit: null };
    expect(payMatches(none, s({ from: 500000 }))).toBe(true);
    expect(payMatches(none, s({ from: 500000, agreed: false }))).toBe(false);
    expect(payMatches(none, s({ agreed: false }))).toBe(true);
    expect(ids(s({ unit: "year", from: 700000, agreed: false }))).toEqual(["M-766"]);
    expect(ids(s({ unit: "year", from: 700000 }))).toHaveLength(6);
  });
});

describe("the address", () => {
  it("round-trips every choice", () => {
    const state = s({
      country: "norway",
      newToday: true,
      trade: ["mechanic", "welder"],
      county: ["nordland"],
      town: ["bergen"],
      distance: 25,
      employer: ["arbeidmatch", "local"],
      language: ["english"],
      kind: ["permanent", "project"],
      hours: ["full", "part"],
      level: ["some"],
      qual: ["fagbrev", "experience"],
      housing: true,
      apply: ["asap", "7d"],
      many: true,
      q: "shift",
      where: "Narvik",
      sort: "pos",
      per: 50,
      page: 2,
    });
    const href = filtersHref("/jobs", state);
    const back = parseFilters(Object.fromEntries(new URL(href, "https://x").searchParams));
    expect(back).toEqual(state);
    expect(filtersHref("/jobs", EMPTY_FILTERS)).toBe("/jobs");
  });
  it("the old ?search=, ?location= and ?english=1 still work", () => {
    const st = parseFilters({ search: "welder", location: "Bergen", english: "1" });
    expect(st).toMatchObject({ q: "welder", where: "Bergen", language: ["english"] });
  });
  it("ignores what it does not know", () => {
    const st = parseFilters({ sort: "x", per: "7", page: "-3", unit: "week", from: "abc", language: "klingon", employment: "slave" });
    expect(st).toMatchObject({ sort: "rec", per: 20, page: 1, unit: "hour", from: null, language: [], kind: [] });
    expect(parseFilters({ country: "finland", distance: "7" })).toMatchObject({ country: "all", distance: 0 });
  });
  it("keeps the page's language", () => {
    expect(filtersQuery(s({ trade: ["mechanic"] }), { lang: "no" }).toString()).toBe("trade=mechanic&lang=no");
  });
});

describe("the options offered", () => {
  it("only options with a job, biggest first; counties with their towns", () => {
    const o = filterOptions(
      JOBS.map((c) => ({ ...marketFacts(c).facts, tradeLabel: c.trade.en, townLabel: c.place, countyLabel: c.county ?? null })),
      EMPTY_FILTERS,
    );
    expect(o.trades.map((t) => t.value)).toEqual(["mechanic", "carpenter", "electrician", "welder"]);
    expect(o.places.map((p) => p.county)).toEqual(["buskerud", "nordland", "more-og-romsdal", "vestland"]);
    expect(o.places[1]).toEqual({ county: "nordland", countyLabel: "Nordland", towns: [{ value: "narvik", label: "Narvik" }, { value: "vagan", label: "Vågan" }] });
    expect(o.housing).toBe(true);
    const none = filterOptions([{ ...FACTS[0], housing: false, many: false, positions: 1 } as JobFacts], EMPTY_FILTERS);
    expect(none.housing).toBe(false);
    expect(none.many).toBe(false);
    expect(none.trades.map((t) => t.value)).toEqual(["welder"]);
  });
  it("never offers healthcare, in no payload of options", () => {
    const care = card({ id: "M-9", trade: { key: "healthcare", en: "Healthcare", no: "helse" } });
    const o = filterOptions([{ ...marketFacts(care).facts, tradeLabel: "Healthcare" }], s({ trade: ["healthcare"] }));
    expect(o.trades).toEqual([]);
    expect(JSON.stringify(o).toLowerCase()).not.toMatch(/health|helse/);
  });
  it("keeps a choice from the address so it can be removed", () => {
    const o = filterOptions(FACTS, s({ town: ["tromso"] }));
    expect(o.places.flatMap((p) => p.towns.map((t) => t.value))).toContain("tromso");
  });
});

describe("search", () => {
  it("finds a word in the advert's text, and a place in town, county and area", () => {
    const m = marketFacts(JOBS[3]);
    expect(searchMatches(m.text, m.place, "turbines", "")).toBe(true);
    expect(searchMatches(m.text, m.place, "", "nordland")).toBe(true);
    expect(searchMatches(m.text, m.place, "narvik", "")).toBe(true);
    expect(searchMatches(m.text, m.place, "welder", "")).toBe(false);
  });
});

describe("sort and pages", () => {
  it("sorts newest first, closing soonest, most positions", () => {
    const items = JOBS.map((c) => marketFacts(c));
    expect(sortFacts(items, "new").map((i) => i.facts.id)[0]).toBe("M-504");
    expect(sortFacts(items, "apply").map((i) => i.facts.id).slice(0, 3)).toEqual(["M-449", "M-504", "M-766"]);
    expect(sortFacts(items, "pos").map((i) => i.facts.id)[0]).toBe("M-710");
  });
  it("paginates and keeps the page in range", () => {
    const list = Array.from({ length: 45 }, (_, i) => i);
    expect(paginate(list, 20, 1)).toMatchObject({ page: 1, pages: 3 });
    expect(paginate(list, 20, 3).items).toHaveLength(5);
    expect(paginate(list, 20, 9).page).toBe(3);
    expect(paginate([], 20, 1)).toEqual({ items: [], page: 1, pages: 1 });
  });

  it("ORDER 1020: own jobs precede market jobs for every sort key, within each group the chosen order holds", () => {
    // One old own job and two newer market jobs.
    const oldOwn = { facts: { id: "own-old", market: false, posted: Date.parse("2026-10-01T00:00:00Z"), applyDate: null, positions: 1 } as JobFacts };
    const newMkt1 = { facts: { id: "mkt-new1", market: true, posted: Date.parse("2026-11-20T00:00:00Z"), applyDate: "2027-02-01", positions: 5 } as JobFacts };
    const newMkt2 = { facts: { id: "mkt-new2", market: true, posted: Date.parse("2026-11-25T00:00:00Z"), applyDate: "2027-01-01", positions: 2 } as JobFacts };
    const mixed = [newMkt1, oldOwn, newMkt2];

    // "new": own first, then market newest first.
    expect(sortFacts(mixed, "new").map((i) => i.facts.id)).toEqual(["own-old", "mkt-new2", "mkt-new1"]);
    // "apply": own first (no applyDate, treated as 9999), then market soonest first.
    expect(sortFacts(mixed, "apply").map((i) => i.facts.id)).toEqual(["own-old", "mkt-new2", "mkt-new1"]);
    // "pos": own first, then market most positions first.
    expect(sortFacts(mixed, "pos").map((i) => i.facts.id)).toEqual(["own-old", "mkt-new1", "mkt-new2"]);

    // A filtered-out own job (not in the array) is absent.
    const marketOnly = [newMkt1, newMkt2];
    expect(sortFacts(marketOnly, "new").every((i) => i.facts.market)).toBe(true);
  });
});

describe("the whole list", () => {
  const own = [{ id: "o1", title: "Carpenter", category: "Construction", location: "Drammen", country: "Norway", hourly_rate_offer: 260, accommodation_provided: true, published_at: "2026-11-30T00:00:00Z", created_at: "2026-11-30T00:00:00Z" } as unknown as PublicJob];

  it("filters our own jobs by the facts they have and hides them on facts only adverts carry", () => {
    expect(buildJobList(own, JOBS, s({ trade: ["carpenter"] }), "en").entries.map((e) => (e.kind === "own" ? e.job.id : e.card.id))).toEqual(["o1", "M-561"]);
    // Drammen sits in Buskerud through the market job there.
    expect(buildJobList(own, JOBS, s({ county: ["buskerud"] }), "en").shown).toBe(3);
    expect(buildJobList(own, JOBS, s({ language: ["english"] }), "en").entries.every((e) => e.kind === "market")).toBe(true);
    expect(buildJobList(own, JOBS, s({ qual: ["experience"] }), "en").entries.every((e) => e.kind === "market")).toBe(true);
    // 260 NOK an hour is 507 000 a year.
    expect(buildJobList(own, JOBS, s({ unit: "year", from: 500000, to: 520000, agreed: false }), "en").entries.map((e) => (e.kind === "own" ? e.job.id : e.card.id))).toEqual(["o1"]);
  });

  it("pages the list and counts every match", () => {
    const many = Array.from({ length: 25 }, (_, i) => card({ id: `M-${100 + i}`, postedAt: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z` }));
    const l = buildJobList([], many, s({ per: 10, page: 3 }), "en");
    expect(l).toMatchObject({ shown: 25, page: 3, pages: 3 });
    expect(l.entries).toHaveLength(5);
    expect(l.facts).toHaveLength(25);
  });

  it("labels trades in the page's language", () => {
    expect(buildJobList([], JOBS, EMPTY_FILTERS, "no").options.trades[0].label).toBe("Mekaniker");
  });

  it("carries the chosen trade to the newsletter sign-up", () => {
    expect(newsletterHref({ trade: ["carpenter"] })).toBe("/newsletter?trade=Carpenter#candidates");
    expect(newsletterHref({ trade: [] })).toBe("/newsletter#candidates");
  });
});
