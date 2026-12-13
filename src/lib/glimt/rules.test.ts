import { describe, expect, it } from "vitest";
import { GLIMT_CARD_DEFAULTS, answerPills, fitTag, roleResultRows, parseAnswers, parsePerPage, placeCards, screensFor, type GlimtAnswers, type GlimtJobFacts } from "./rules";

const job = (over: Partial<GlimtJobFacts> = {}): GlimtJobFacts => ({
  trade_label: "Tiler",
  trade_family: "Tiler",
  years_required: null,
  language: null,
  needs_d_number: false,
  needs_norway: false,
  ...over,
});
const ans = (over: Partial<GlimtAnswers> = {}): GlimtAnswers => ({
  trade: "Tiler",
  family: "Tiler",
  years: "1to3",
  in_norway: false,
  d_number: false,
  language: "english",
  ...over,
});

describe("fitTag", () => {
  it("fits on the same trade family when nothing else is asked", () => {
    expect(fitTag(ans(), job())).toBe("fits");
  });
  it("is Other trade for another family", () => {
    expect(fitTag(ans({ trade: "Welder", family: "Welder" }), job())).toBe("other_trade");
  });
  it("meets the years asked, and more is never a minus", () => {
    expect(fitTag(ans({ years: "1to3" }), job({ years_required: 3 }))).toBe("almost");
    expect(fitTag(ans({ years: "gt3" }), job({ years_required: 3 }))).toBe("fits");
    expect(fitTag(ans({ years: "gt3" }), job({ years_required: 1 }))).toBe("fits");
  });
  it("needs the language the job asks; Neither yet fits nothing", () => {
    expect(fitTag(ans({ language: "norwegian" }), job({ language: "english" }))).toBe("language");
    expect(fitTag(ans({ language: "both" }), job({ language: "norwegian" }))).toBe("fits");
    expect(fitTag(ans({ language: "neither" }), job())).toBe("language");
  });
  it("never filters on what the advert does not state", () => {
    expect(fitTag(ans({ in_norway: false, d_number: false }), job())).toBe("fits");
    expect(fitTag(ans({ d_number: false }), job({ needs_d_number: true }))).toBe("almost");
  });
});

describe("placeCards", () => {
  const kinds = (n: number, show = true, cards = GLIMT_CARD_DEFAULTS) =>
    placeCards(n, cards, show)
      .map((s, i) => (s.kind === "job" ? null : `${s.kind}@${i}`))
      .filter(Boolean);

  it("puts the check after the 4th job and Good to know after the 12th, then every 15", () => {
    const slots = placeCards(60, GLIMT_CARD_DEFAULTS, true);
    const jobsBefore = (i: number) => slots.slice(0, i).filter((s) => s.kind === "job").length;
    const cards = slots.map((s, i) => ({ s, i })).filter((x) => x.s.kind !== "job");
    expect(cards.map((c) => [c.s.kind, jobsBefore(c.i)])).toEqual([
      ["fit", 4],
      ["facts", 12],
      ["facts", 27],
      ["facts", 42],
    ]);
  });
  it("shows at most max_cards and never two in a row", () => {
    const slots = placeCards(200, { fit_after: 4, facts_after: 4, facts_every: 2, max_cards: 4 }, true);
    expect(slots.filter((s) => s.kind !== "job")).toHaveLength(4);
    for (let i = 1; i < slots.length; i++) expect(slots[i].kind !== "job" && slots[i - 1].kind !== "job").toBe(false);
  });
  it("shows no card to a signed-in candidate, and none after the last job", () => {
    expect(kinds(30, false)).toEqual([]);
    expect(kinds(4)).toEqual([]);
  });
});

describe("answers", () => {
  it("reads back only complete answers and says them as pills", () => {
    expect(parseAnswers({ trade: "Tiler" })).toBeNull();
    const a = parseAnswers(ans({ years: "gt3", language: "both", d_number: true }));
    expect(a && answerPills(a)).toEqual(["Tiler · over 3 years", "Not in Norway now", "Has a D-number", "English and Norwegian"]);
  });
});

describe("encodeCheck / decodeCheck", () => {
  it("carries the five answers on the registration address and back", async () => {
    const { encodeCheck, decodeCheck } = await import("./rules");
    const a = ans({ trade: "Car mechanic", years: "gt3", in_norway: true, language: "neither" });
    expect(decodeCheck(encodeCheck(a))).toEqual({ ...a, family: null });
    expect(decodeCheck("Tiler~gt3~2~0~english")).toBeNull();
    expect(decodeCheck(null)).toBeNull();
  });
});

describe("8 December 2026: the role decides, not the family", () => {
  const fam = "Finishing Worker";
  const j = (label: string, family = fam) => job({ trade_label: label, trade_family: family });
  it("a tiler does not fit the plasterer or the bricklayer job of the same family", () => {
    const a = ans({ trade: "Tiler", family: fam });
    expect(fitTag(a, j("Tiler"))).toBe("fits");
    expect(fitTag(a, j("Plasterer"))).toBe("other_trade");
    expect(fitTag(a, j("Bricklayer"))).toBe("other_trade");
  });
  it("two names of one role in one family still meet", () => {
    expect(fitTag(ans({ trade: "Tile setter", family: fam }), j("Tiler"))).toBe("fits");
    expect(fitTag(ans({ trade: "Car mechanic", family: "Mechanic" }), j("Car mechanics", "Mechanic"))).toBe("fits");
  });
  it("a shared generic word is not a shared role", () => {
    expect(fitTag(ans({ trade: "Finishing worker", family: fam }), j("Tunnel worker"))).toBe("other_trade");
  });
  it("the same stem in another family is another trade", () => {
    expect(fitTag(ans({ trade: "Painter", family: "Painter" }), j("Paint line operator", "Industry"))).toBe("other_trade");
  });
});

describe("screensFor: jobs per page on a computer (ORDER 857, boards Main, Two, Four, Video)", () => {
  const NOVID = [false, false, false, false, false, false];
  it("one per page keeps the feed's order, a job a screen, cards in place", () => {
    const slots = placeCards(6, { fit_after: 2, facts_after: 99, facts_every: 15, max_cards: 4 }, true);
    expect(screensFor(slots, NOVID, 1)).toEqual([
      { kind: "jobs", items: [0] },
      { kind: "jobs", items: [1] },
      { kind: "fit" },
      { kind: "jobs", items: [2] },
      { kind: "jobs", items: [3] },
      { kind: "jobs", items: [4] },
      { kind: "jobs", items: [5] },
    ]);
  });
  it("two and four per page group the jobs as drawn", () => {
    const slots = placeCards(6, GLIMT_CARD_DEFAULTS, false);
    expect(screensFor(slots, NOVID, 2).map((s) => (s.kind === "jobs" ? s.items : s.kind))).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(screensFor(slots, NOVID, 4).map((s) => (s.kind === "jobs" ? s.items : s.kind))).toEqual([[0, 1, 2, 3], [4, 5]]);
  });
  it("a video job stands alone, comes first, and one follows every grid while there are any", () => {
    const slots = placeCards(7, GLIMT_CARD_DEFAULTS, false);
    const video = [false, true, false, false, true, false, false];
    expect(screensFor(slots, video, 2).map((s) => (s.kind === "jobs" ? s.items : s.kind))).toEqual([[1], [0, 2], [4], [3, 5], [6]]);
    expect(screensFor(slots, video, 4).map((s) => (s.kind === "jobs" ? s.items : s.kind))).toEqual([[1], [0, 2, 3, 5], [4], [6]]);
  });
  it("no job is skipped and the cards keep the whole screen, never two in a row", () => {
    const slots = placeCards(10, { fit_after: 4, facts_after: 6, facts_every: 15, max_cards: 4 }, true);
    const screens = screensFor(slots, Array(10).fill(false), 4);
    expect(screens.flatMap((s) => (s.kind === "jobs" ? s.items : [])).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(screens.map((s) => s.kind)).toEqual(["jobs", "fit", "jobs", "facts", "jobs"]);
    for (let i = 1; i < screens.length; i++) expect(screens[i].kind === "jobs" || screens[i - 1].kind === "jobs").toBe(true);
  });
  it("per page is read safely from the device", () => {
    expect(parsePerPage("2")).toBe(2);
    expect(parsePerPage("4")).toBe(4);
    expect(parsePerPage("3")).toBe(1);
    expect(parsePerPage(null)).toBe(1);
  });
});

describe("ORDER 1037: the result lists only the chosen role", () => {
  const fam = "Finishing Worker";
  const f = (id: string, over: Partial<GlimtJobFacts> | null) => ({ id, fit: over === null ? null : job({ trade_family: fam, ...over }) });
  it("fits first, then almost, nothing of another role or without a verdict", () => {
    const a = ans({ trade: "Tiler", family: fam, years: "1to3" });
    const rows = roleResultRows(a, [
      f("plasterer", { trade_label: "Plasterer" }),
      f("almost", { trade_label: "Tiler", years_required: 3 }),
      f("advert", null),
      f("tiler", { trade_label: "Tiler" }),
      f("setter", { trade_label: "Tile setter" }),
    ]);
    expect(rows.map((r) => [r.j.id, r.tag])).toEqual([["tiler", "fits"], ["setter", "fits"], ["almost", "almost"]]);
  });
  it("is empty when no job has the role", () => {
    expect(roleResultRows(ans({ trade: "Welder", family: "Welder" }), [f("t", { trade_label: "Tiler" })])).toEqual([]);
  });
});
