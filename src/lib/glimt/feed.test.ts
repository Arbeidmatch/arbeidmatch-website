import { describe, expect, it } from "vitest";
import { countryName } from "./feed";

describe("countryName (ORDER 858: the country by its name, as the phone boards draw it)", () => {
  it("turns a two-letter code into the English name", () => {
    expect(countryName("NO")).toBe("Norway");
    expect(countryName("se")).toBe("Sweden");
  });

  it("keeps a name as written and an unknown code as it came", () => {
    expect(countryName("Norway")).toBe("Norway");
    expect(countryName(" Norway ")).toBe("Norway");
    expect(countryName("ZZ")).toBe("ZZ");
    expect(countryName("")).toBe("");
  });
});
