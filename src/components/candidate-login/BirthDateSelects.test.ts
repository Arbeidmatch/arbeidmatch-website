import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { birthYears, daysInChosenMonth, isoFromParts, partsFromIso, withPart } from "./BirthDateSelects";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("date of birth as day, month and year", () => {
  it("gives YYYY-MM-DD only once all three parts are chosen", () => {
    expect(isoFromParts({ day: "5", month: "3", year: "1995" })).toBe("1995-03-05");
    expect(isoFromParts({ day: "5", month: "", year: "1995" })).toBe("");
    expect(isoFromParts({ day: "", month: "3", year: "1995" })).toBe("");
    expect(isoFromParts({ day: "5", month: "3", year: "" })).toBe("");
  });

  it("reads a date back into its parts", () => {
    expect(partsFromIso("1995-03-05")).toEqual({ day: "5", month: "3", year: "1995" });
    expect(partsFromIso("")).toEqual({ day: "", month: "", year: "" });
  });

  it("never sends a day the month does not have", () => {
    expect(daysInChosenMonth({ day: "", month: "2", year: "1996" })).toBe(29);
    expect(daysInChosenMonth({ day: "", month: "2", year: "1995" })).toBe(28);
    expect(daysInChosenMonth({ day: "", month: "", year: "" })).toBe(31);
    // 31 chosen, then February: the day is asked again instead of an impossible date going out.
    expect(withPart({ day: "31", month: "1", year: "1990" }, { month: "2" })).toEqual({ day: "", month: "2", year: "1990" });
    expect(withPart({ day: "29", month: "2", year: "1996" }, { year: "1995" })).toEqual({ day: "", month: "2", year: "1995" });
    expect(isoFromParts({ day: "31", month: "4", year: "1990" })).toBe("");
  });

  it("offers every year an adult can be born in, and a few below it so the age rule can answer", () => {
    const years = birthYears(2026);
    expect(years[0]).toBe("2011");
    expect(years).toContain("2008");
    expect(years).toContain("1960");
    expect(years.at(-1)).toBe("1926");
  });

  // A phone's calendar opens on today with later days greyed out, and people did not find the year.
  it("no door asks a date of birth with the browser's calendar", () => {
    for (const file of ["src/components/candidate-login/CandidateLoginScreen.tsx", "src/components/site/sheet/CandidateSheets.tsx"]) {
      const source = read(file);
      expect(source).toContain("<BirthDateSelects");
      expect(source).not.toMatch(/type="date"[^>]*autoComplete="bday"/);
    }
  });
});
