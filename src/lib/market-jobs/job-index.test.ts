import { describe, expect, it, vi } from "vitest";

import { EMPTY_FILTERS, optionCount, parseFilters, type FilterState } from "./filters";
import { indexItems, loadJobIndex, parseJobIndex, selectList, type JobIndex } from "./job-index";
import { buildJobList, marketRow, ownRow } from "./job-list";
import type { MarketSiteCard } from "./types";
import type { PublicJob } from "@/lib/jobs-fetch";

/**
 * ORDER 711: the browser filters /jobs from the index with the same function the
 * server renders the first screen with, so a press and a shared link agree.
 */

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

const MARKET: MarketSiteCard[] = [
  card({ id: "M-449", trade: { key: "welder", en: "Welder", no: "sveiser" }, title: "Welder", place: "Drammen", county: "Buskerud", norwegianRequired: true, applyByDate: "2026-12-01", postedAt: "2026-11-20T00:00:00Z", employmentKind: "permanent", employmentExtent: "full_time" }),
  card({ id: "M-561", trade: { key: "carpenter", en: "Carpenter", no: "tømrer" }, title: "Carpenter", place: "Ringerike", county: "Buskerud", applyAsap: true, positions: 3, postedAt: "2026-11-21T00:00:00Z", employmentKind: "temporary", housingMentioned: true }),
  card({ id: "M-710", title: "Mechanical Shift Technician", place: "Narvik", county: "Nordland", englishWorks: true, applyByDate: "2027-01-05", positions: 13, postedAt: "2026-11-23T00:00:00Z", words: "shift technician turbines offshore" }),
  card({ id: "M-766", place: "Bergen", county: "Vestland", experienceInsteadOfCertificate: true, positions: 4, postedAt: "2026-11-24T00:00:00Z", pay: "703 779-760 077 NOK/year", payMin: 703779, payMax: 760077, payUnit: "year" }),
];

const OWN = [
  { id: "o1", title: "Carpenter", category: "Construction", location: "Drammen", country: "Norway", hourly_rate_offer: 260, accommodation_provided: true, public_slug: "carpenter-drammen-am-j-2026-1a", published_at: "2026-11-30T00:00:00Z", created_at: "2026-11-30T00:00:00Z", public_views: 12, public_likes: 2 },
  { id: "o2", title: "Car mechanic", category: "Automotive", location: "Bergen", country: "Norway", hourly_rate_offer: null, accommodation_provided: false, public_slug: "car-mechanic-bergen-am-j-2026-2b", published_at: "2026-11-29T00:00:00Z", created_at: "2026-11-29T00:00:00Z", public_requires_norwegian: true },
] as unknown as PublicJob[];

/** The index exactly as the browser receives it: built on the server, through JSON. */
function browserIndex(): JobIndex {
  const sent: JobIndex = { v: 1, own: OWN.map(ownRow), market: MARKET.map(marketRow), privateTest: false, staff: false, ats: "https://ats.example" };
  return parseJobIndex(JSON.parse(JSON.stringify(sent)))!;
}

const QUERIES: Array<Record<string, string>> = [
  {},
  { trade: "carpenter" },
  { county: "buskerud" },
  { town: "bergen,narvik" },
  { language: "english" },
  { employment: "housing" },
  { unit: "year", from: "500000", agreed: "0" },
  { sort: "pos", per: "10" },
  { trade: "mechanic,carpenter", sort: "apply", page: "2", per: "10" },
];

const ids = (entries: Array<{ kind: "own"; job: { id: string } } | { kind: "market"; card: { id: string } }>) => entries.map((e) => (e.kind === "own" ? e.job.id : e.card.id));

describe("one list function for the server and the browser", () => {
  it.each(QUERIES)("gives the same list, counts and options for %o", (q) => {
    const s = parseFilters(q);
    const server = buildJobList(OWN, MARKET, s, "en");
    const idx = browserIndex();
    const browser = selectList(indexItems(idx.own, idx.market, "en"), s);
    expect(ids(browser.entries)).toEqual(ids(server.entries));
    expect({ shown: browser.shown, page: browser.page, pages: browser.pages }).toEqual({ shown: server.shown, page: server.page, pages: server.pages });
    expect(browser.facts).toEqual(server.facts);
    expect(browser.options).toEqual(server.options);
  });

  it("keeps the server's answer to a word search, which read the advert's text the index leaves out", () => {
    const s = parseFilters({ q: "turbines" });
    const server = buildJobList(OWN, MARKET, s, "en");
    expect(ids(server.entries)).toEqual(["M-710"]);
    const idx = browserIndex();
    expect(idx.market.every((c) => c.words === undefined)).toBe(true);
    const left = new Set(server.facts.map((f) => f.id));
    const browser = selectList(indexItems(idx.own, idx.market, "en"), s, (i) => left.has(i.facts.id));
    expect(ids(browser.entries)).toEqual(ids(server.entries));
  });

  it("counts add up: each trade's count is the list that trade gives, and together they cover every job with a trade", () => {
    const items = indexItems(browserIndex().own, browserIndex().market, "en");
    const all = selectList(items, EMPTY_FILTERS);
    const total = all.options.trades.reduce((n, o) => n + optionCount(all.facts, EMPTY_FILTERS, "trade", o.value), 0);
    expect(total).toBe(all.facts.filter((f) => f.trade).length);
    for (const o of all.options.trades) {
      const s: FilterState = { ...EMPTY_FILTERS, trade: [o.value] };
      expect(selectList(items, s).shown).toBe(optionCount(all.facts, EMPTY_FILTERS, "trade", o.value));
    }
  });

  it("carries public advert facts only, drawn ready for the card", () => {
    const row = ownRow(OWN[0]);
    expect(row.href).toBe("/stilling/carpenter-drammen-am-j-2026-1a");
    expect(row.rate).toBe("260 NOK/hour");
    expect(row.tradeName).toBe("Carpenter");
    expect(Object.keys(row)).not.toContain("external_url");
  });
});

describe("ORDER 955: the ids of every job the choices leave", () => {
  const many: MarketSiteCard[] = Array.from({ length: 25 }, (_, i) =>
    card({
      id: `M-${100 + i}`,
      trade: i % 5 === 0 ? { key: "welder", en: "Welder", no: "sveiser" } : { key: "carpenter", en: "Carpenter", no: "tomrer" },
      place: i % 2 ? "Bergen" : "Narvik",
      postedAt: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
    }),
  );
  const items = indexItems([], many, "en");

  it("returns every matching id in sort order, across pages, and none that does not match", () => {
    const s: FilterState = { ...EMPTY_FILTERS, trade: ["carpenter"], per: 10, page: 1 };
    const page1 = selectList(items, s);
    const page3 = selectList(items, { ...s, page: 3 });
    // 20 carpenters in 2 pages of 10: the page holds 10, the ids hold all 20.
    expect(page1.entries).toHaveLength(10);
    expect(page1.shown).toBe(20);
    expect(page1.ids).toHaveLength(20);
    expect(page3.ids).toEqual(page1.ids);
    expect(page1.ids.every((id) => many.find((c) => c.id === id)?.trade.key === "carpenter")).toBe(true);
    expect(new Set(page1.ids).size).toBe(20);
    // The page is the first ten of those ids, in the same order.
    expect(page1.entries.map((e) => (e.kind === "market" ? e.card.id : e.job.id))).toEqual(page1.ids.slice(0, 10));
    // Newest first, as the list sorts it.
    expect(page1.ids[0]).toBe("M-124");
  });

  it("holds every job with no choice, and none when the choices leave nothing", () => {
    expect(selectList(items, { ...EMPTY_FILTERS, per: 10 }).ids).toHaveLength(25);
    expect(selectList(items, { ...EMPTY_FILTERS, trade: ["welder"], town: ["nowhere"] }).ids).toEqual([]);
  });

  it("the server's answer carries the same ids", () => {
    const s = parseFilters({ trade: "carpenter" });
    const server = buildJobList(OWN, MARKET, s, "en");
    expect(server.ids).toEqual(selectList(indexItems(OWN.map(ownRow), MARKET, "en"), s).ids);
    expect(server.ids).toHaveLength(server.shown);
  });
});

describe("loading the index", () => {
  it("answers null, never an empty list, when the index fails to load", async () => {
    const down = vi.fn(async () => new Response("{}", { status: 503 }));
    expect(await loadJobIndex("/jobs/index.json", down as unknown as typeof fetch)).toBeNull();
    const broken = vi.fn(async () => new Response("<html>", { status: 200 }));
    expect(await loadJobIndex("/jobs/index.json", broken as unknown as typeof fetch)).toBeNull();
    const offline = vi.fn(async () => {
      throw new TypeError("offline");
    });
    expect(await loadJobIndex("/jobs/index.json", offline as unknown as typeof fetch)).toBeNull();
    const wrong = vi.fn(async () => Response.json({ jobs: [] }));
    expect(await loadJobIndex("/jobs/index.json", wrong as unknown as typeof fetch)).toBeNull();
  });

  it("reads a good index", async () => {
    const good = vi.fn(async () => Response.json(browserIndex()));
    const idx = await loadJobIndex("/jobs/index.json", good as unknown as typeof fetch);
    expect(idx?.own.map((r) => r.id)).toEqual(["o1", "o2"]);
    expect(idx?.market).toHaveLength(4);
  });
});
