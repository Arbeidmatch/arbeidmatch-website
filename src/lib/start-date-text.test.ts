import { describe, expect, it } from "vitest";
import { startDateText } from "./start-date-text";

describe("startDateText", () => {
  it("shows an ISO date as dd.mm.yyyy", () => {
    expect(startDateText("2027-02-01")).toBe("01.02.2027");
    expect(startDateText(" 2027-02-01 ")).toBe("01.02.2027");
  });
  it("drops the time of an ISO date-time", () => {
    expect(startDateText("2027-02-01T00:00:00Z")).toBe("01.02.2027");
    expect(startDateText("2027-02-01T08:30:00+01:00")).toBe("01.02.2027");
  });
  it("leaves free text and empty text as it is", () => {
    expect(startDateText("ASAP")).toBe("ASAP");
    expect(startDateText("January 2027")).toBe("January 2027");
    expect(startDateText("")).toBe("");
    expect(startDateText("2027-13-45")).toBe("2027-13-45");
  });
});
