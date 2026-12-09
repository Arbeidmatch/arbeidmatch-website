import { describe, expect, it } from "vitest";

import {
  marketPageIndexable,
  marketSitemapPaths,
  cleanFitAnswers,
  cleanPreviewToken,
  englishWorksOnly,
  filterMarketSearch,
  isMarketId,
  mapImageUrl,
  marketCardView,
  mergeNewestFirst,
  openMapUrl,
  parseEnglishFilter,
  payMonth,
  staffPictureUrl,
  safePreviewNext,
  spacedNumber,
  validateEventBody,
} from "./pure";
import type { MarketSiteCard } from "./types";

function card(over: Partial<MarketSiteCard> = {}): MarketSiteCard {
  return {
    id: "M-12",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "carpenter", en: "Carpenter", no: "tømrer" },
    title: "Carpenter",
    place: "Rælingen",
    zone: "Oslo area",
    employer: "local employer",
    pay: null,
    perks: ["Company car", "Tools and equipment", "Permanent job", "Full time"],
    englishWorks: false,
    experienceInsteadOfCertificate: false,
    newToday: false,
    positions: 1,
    applyBy: null,
    postedAt: "2026-11-20T08:00:00Z",
    recruitmentOnly: false,
    ...over,
  };
}

describe("the preview route's next path", () => {
  it("allows the list and one market job only", () => {
    expect(safePreviewNext("/jobs")).toBe("/jobs");
    expect(safePreviewNext("/jobs/m/M-12")).toBe("/jobs/m/M-12");
  });

  it("sends everything else to the list", () => {
    for (const bad of [null, undefined, "", "/", "//evil.example", "https://evil.example/jobs", "/jobs/m/12", "/jobs/m/M-12/x", "/jobs/carpenter", "/jobs/m/M-12?x=1", "/jobs/m/M-1a"]) {
      expect(safePreviewNext(bad)).toBe("/jobs");
    }
  });

  it("keeps only token-shaped values", () => {
    expect(cleanPreviewToken("abc.def-123_456")).toBe("abc.def-123_456");
    expect(cleanPreviewToken("short")).toBeNull();
    expect(cleanPreviewToken("has space inside")).toBeNull();
    expect(cleanPreviewToken(undefined)).toBeNull();
  });

  it("recognises market ids", () => {
    expect(isMarketId("M-12")).toBe(true);
    expect(isMarketId("m-12")).toBe(false);
    expect(isMarketId("M-")).toBe(false);
  });
});

describe("the event body", () => {
  it("takes the simple events without a reason", () => {
    for (const kind of ["view", "keep", "interested", "send", "recommend", "check_source"]) {
      expect(validateEventBody({ kind, reason: "pay", note: "x" })).toEqual({ ok: true, value: { kind } });
    }
  });

  it("refuses an unknown kind or no body", () => {
    expect(validateEventBody({ kind: "apply" })).toEqual({ ok: false, error: "invalid_kind" });
    expect(validateEventBody(null)).toEqual({ ok: false, error: "invalid_body" });
  });

  it("needs a reason from the right list for pass and report", () => {
    expect(validateEventBody({ kind: "pass", reason: "pay" })).toEqual({ ok: true, value: { kind: "pass", reason: "pay" } });
    expect(validateEventBody({ kind: "pass", reason: "fraud" })).toEqual({ ok: false, error: "invalid_reason" });
    expect(validateEventBody({ kind: "report", reason: "fraud" })).toEqual({ ok: true, value: { kind: "report", reason: "fraud" } });
    expect(validateEventBody({ kind: "report" })).toEqual({ ok: false, error: "invalid_reason" });
  });

  it("needs a note for other, and trims and caps it", () => {
    expect(validateEventBody({ kind: "pass", reason: "other", note: "   " })).toEqual({ ok: false, error: "note_required" });
    expect(validateEventBody({ kind: "report", reason: "other", note: " odd " })).toEqual({ ok: true, value: { kind: "report", reason: "other", note: "odd" } });
    const long = validateEventBody({ kind: "pass", reason: "other", note: "x".repeat(900) });
    expect(long.ok && long.value.note?.length).toBe(500);
  });
});

describe("a market card in the list", () => {
  it("says local employer and never another employer", () => {
    const v = marketCardView(card());
    expect(v.placeLine).toBe("Rælingen, Oslo area, local employer");
    expect(marketCardView(card({ place: null, zone: null })).placeLine).toBe("local employer");
    expect(v.idLine).toBe("Job ID M-12");
    expect(v.href).toBe("/jobs/m/M-12");
  });

  it("shows the first two whole perks, how many more, and the badges in one order (ORDER 688)", () => {
    const v = marketCardView(card({ englishWorks: true, experienceInsteadOfCertificate: true, newToday: true, positions: 3 }));
    expect(v.perks).toEqual(["Company car", "Tools and equipment"]);
    expect(v.morePerks).toBe("and 2 more");
    expect(v.badges.map((b) => b.label)).toEqual(["English works", "Experience vs trade certificate", "3 positions", "New today"]);
    expect(marketCardView(card()).badges.map((b) => b.label)).toEqual(["1 position"]);
  });

  it("says Norwegian required where the advert requires it, English works where English is enough, neither when it says nothing (ORDER 617)", () => {
    expect(marketCardView(card({ norwegianRequired: true })).badges.map((b) => b.label)[0]).toBe("Norwegian required");
    expect(marketCardView(card({ norwegianRequired: true }), false, "no").badges.map((b) => b.label)[0]).toBe("Krever norsk");
    expect(marketCardView(card({ englishWorks: true })).badges.map((b) => b.label)[0]).toBe("English works");
    const silent = marketCardView(card()).badges.map((b) => b.label);
    expect(silent).not.toContain("Norwegian required");
    expect(silent).not.toContain("English works");
  });

  it("shows the advert's pay when it states it; otherwise that pay is agreed with the employer (ORDER 660)", () => {
    expect(marketCardView(card()).pay).toBe("Pay agreed with the employer");
    expect(marketCardView(card()).payStated).toBe(false);
    expect(marketCardView(card(), false, "no").pay).toBe("Lønn avtales med arbeidsgiveren");
    expect(marketCardView(card(), false, "ro").pay).toBe("Salariul se stabilește cu angajatorul");
    expect(marketCardView(card({ pay: "250 NOK/hour" })).pay).toBe("250 NOK/hour");
    expect(marketCardView(card({ pay: "250 NOK/hour" })).payStated).toBe(true);
  });

  it("never shows the legal minimum as the card's pay, in any language (ORDER 660)", () => {
    const payFloor = { label: "Starting 276.48 NOK/hour", level: "Legal minimum pay in construction.", rate: 276.48, sector: "construction", source: { text: "Arbeidstilsynet", url: "https://www.arbeidstilsynet.no/" } };
    for (const lang of ["en", "no", "ro"] as const) {
      const pay = marketCardView(card({ payFloor }), false, lang).pay ?? "";
      expect(pay).not.toMatch(/\d/);
    }
    expect(marketCardView(card({ pay: "250 NOK/hour", payFloor })).pay).toBe("250 NOK/hour");
  });

  it("shows the advert's own title when it says more than the trade word (ORDER 660)", () => {
    expect(marketCardView(card({ advertTitle: "Kranbilsjåfør" })).advertTitle).toBe("Kranbilsjåfør");
    expect(marketCardView(card({ advertTitle: card().trade.no })).advertTitle).toBeNull();
    expect(marketCardView(card()).advertTitle).toBeNull();
  });

  it("marks a private test from the list or the card", () => {
    expect(marketCardView(card()).privateTest).toBe(false);
    expect(marketCardView(card(), true).privateTest).toBe(true);
    expect(marketCardView(card({ privateTest: true })).privateTest).toBe(true);
  });
});

describe("mixing the lists", () => {
  const own = [
    { id: "a", at: "2026-11-25T00:00:00Z" },
    { id: "b", at: "2026-11-10T00:00:00Z" },
  ];
  const at = (j: { at: string }) => j.at;

  it("leaves our list untouched without market jobs", () => {
    expect(mergeNewestFirst(own, [], at)).toEqual(own.map((job) => ({ kind: "own", job })));
  });

  it("weaves market jobs in by date, newest first", () => {
    const merged = mergeNewestFirst(own, [card({ id: "M-1", postedAt: "2026-11-01T00:00:00Z" }), card({ id: "M-2", postedAt: "2026-11-20T00:00:00Z" })], at);
    expect(merged.map((e) => (e.kind === "own" ? e.job.id : e.card.id))).toEqual(["a", "M-2", "b", "M-1"]);
  });

  it("filters market jobs by title, trade and place", () => {
    const cards = [card(), card({ id: "M-2", title: "Mason", trade: { key: "mason", en: "Mason", no: "murer" }, place: "Trondheim", zone: null })];
    expect(filterMarketSearch(cards, "murer", "").map((c) => c.id)).toEqual(["M-2"]);
    expect(filterMarketSearch(cards, "", "raelingen").map((c) => c.id)).toEqual(["M-12"]);
    expect(filterMarketSearch(cards, "carpenter", "Trondheim")).toEqual([]);
  });

  it("keeps only the jobs where English works, and turns on only for ?english=1 (ORDER 596)", () => {
    const cards = [card({ id: "M-1", englishWorks: true }), card({ id: "M-2", englishWorks: false })];
    expect(englishWorksOnly(cards).map((c) => c.id)).toEqual(["M-1"]);
    expect(englishWorksOnly([])).toEqual([]);
    expect(parseEnglishFilter("1")).toBe(true);
    expect(parseEnglishFilter(["1", "0"])).toBe(true);
    for (const v of [undefined, "", "0", "true", "yes"]) expect(parseEnglishFilter(v)).toBe(false);
  });
});

describe("cleanFitAnswers", () => {
  it("keeps only known ids with true or false", () => {
    expect(cleanFitAnswers({ answers: { r1: true, r2: false, lang: true, r9: "yes", x: true, __proto__: true } })).toEqual({ r1: true, r2: false, lang: true });
  });
  it("keeps the answers to the English page's own set (ORDER 865)", () => {
    expect(cleanFitAnswers({ answers: { er1: true, er2: false, elang: true, ex1: true } })).toEqual({ er1: true, er2: false, elang: true });
  });
  it("answers nothing for a bad body", () => {
    expect(cleanFitAnswers(null)).toEqual({});
    expect(cleanFitAnswers({ answers: [true] })).toEqual({});
  });
});

describe("payMonth (Check my pay)", () => {
  it("full time at the construction minimum, rounded to 100 NOK", () => {
    // 37.5 h x 276.48 x 52 / 12 = 44 928
    expect(payMonth(276.48, 37.5)).toEqual({ hours: 37.5, overtime: 0, month: 44900 });
  });

  it("pays hours above 40 a week at 40 % extra, never the hours up to 40", () => {
    expect(payMonth(100, 40).overtime).toBe(0);
    // (40 x 100 + 5 x 140) x 52 / 12 = 20 367
    expect(payMonth(100, 45)).toEqual({ hours: 45, overtime: 5, month: 20400 });
  });

  it("a rotation averages full time", () => {
    expect(payMonth(276.48, "rotation")).toEqual(payMonth(276.48, 37.5));
  });

  it("writes money with a space between thousands", () => {
    expect(spacedNumber(44900)).toBe("44 900");
    expect(spacedNumber(900)).toBe("900");
    expect(spacedNumber(1234567)).toBe("1 234 567");
  });
});

describe("the map of where the job is", () => {
  it("asks Kartverket's map service for a box around the point, wider by the latitude", () => {
    const url = new URL(mapImageUrl({ lat: 60, lon: 11 }));
    expect(url.host).toBe("wms.geonorge.no");
    const [s, w, n, e] = (url.searchParams.get("BBOX") ?? "").split(",").map(Number);
    expect((s + n) / 2).toBeCloseTo(60, 4);
    expect((w + e) / 2).toBeCloseTo(11, 4);
    // 800x300 at 60 degrees north: the longitude span is 2 * (800/300) times the latitude span.
    expect((e - w) / (n - s)).toBeCloseTo((2 * 800) / 300, 2);
    expect(url.searchParams.get("CRS")).toBe("EPSG:4326");
  });

  it("opens the same point on a movable map", () => {
    expect(openMapUrl({ lat: 59.93, lon: 11.07 })).toBe("https://www.openstreetmap.org/?mlat=59.93000&mlon=11.07000#map=12/59.93000/11.07000");
  });
});

describe("staffPictureUrl (rule 16)", () => {
  it("opens the job's own picture editor in RecOS", () => {
    expect(staffPictureUrl("https://ats.arbeidmatch.no/", "3f2a-1")).toBe("https://ats.arbeidmatch.no/jobs/3f2a-1?edit=image");
  });

  it("keeps an odd id inside the path", () => {
    expect(staffPictureUrl("https://ats.arbeidmatch.no", "a/b?c")).toBe("https://ats.arbeidmatch.no/jobs/a%2Fb%3Fc?edit=image");
  });
});

describe("ORDER 654: market pages in search", () => {
  const open = { state: "open" as const, privateTest: false };
  it("lets an open job seen by an ordinary visitor be indexed", () => {
    expect(marketPageIndexable(open, false, null)).toBe(true);
  });
  it("keeps a closed job, a private-test view and every staff preview out", () => {
    expect(marketPageIndexable({ ...open, state: "closed" }, false, null)).toBe(false);
    expect(marketPageIndexable({ ...open, privateTest: true }, false, null)).toBe(false);
    expect(marketPageIndexable(open, true, null)).toBe(false);
    expect(marketPageIndexable(open, false, "a".repeat(40))).toBe(false);
  });
  it("lists only open public jobs in the sitemap, and nothing from a preview list", () => {
    const jobs = [
      { id: "M-10", ...open },
      { id: "M-11", state: "closed" as const, privateTest: false },
      { id: "M-12", state: "open" as const, privateTest: true },
      { id: "bad", ...open },
    ];
    expect(marketSitemapPaths({ jobs, privateTest: false, staff: false })).toEqual(["/jobs/m/M-10"]);
    expect(marketSitemapPaths({ jobs, privateTest: true, staff: false })).toEqual([]);
    expect(marketSitemapPaths({ jobs, privateTest: false, staff: true })).toEqual([]);
  });
});
