import { describe, expect, it } from "vitest";
import { LIST_TEXTS } from "./i18n";
import { ownPayLine } from "./pay-line";

describe("ownPayLine (ORDER 819)", () => {
  it("shows a stated rate as given", () => {
    expect(ownPayLine("250 NOK/hour", LIST_TEXTS.en)).toBe("250 NOK/hour");
  });

  it("reads the same for a job without a rate wherever it is drawn", () => {
    expect(ownPayLine(null, LIST_TEXTS.en)).toBe("Agreed at interview");
    expect(ownPayLine(undefined, LIST_TEXTS.en)).toBe("Agreed at interview");
    expect(ownPayLine("  ", LIST_TEXTS.en)).toBe("Agreed at interview");
  });

  it("follows the list language", () => {
    expect(ownPayLine(null, LIST_TEXTS.no)).toBe("Avtales på intervjuet");
  });

  it("leaves the market wording alone", () => {
    expect(LIST_TEXTS.en.payInAdvert).toBe("Pay in the advert");
  });
});
