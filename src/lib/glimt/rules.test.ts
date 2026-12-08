import { describe, expect, it } from "vitest";
import { GLIMT_CARD_DEFAULTS, answerPills, fitTag, parseAnswers, placeCards, type GlimtAnswers, type GlimtJobFacts } from "./rules";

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
