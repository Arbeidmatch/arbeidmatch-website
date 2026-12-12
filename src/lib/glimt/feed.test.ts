import { describe, expect, it } from "vitest";
import { countryName, glimtRoleOf } from "./feed";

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

describe("the role of a job (ORDER 956: the trade, never the town)", () => {
  it("takes the trade a source gives and keys it by the trade key", () => {
    expect(glimtRoleOf({ label: "Plasterer", key: "plasterer" }, "Plasterer - Trondheim")).toEqual({ role: "Plasterer", roleKey: "plasterer" });
  });

  it("keys by the lower-cased label when the source gave no key", () => {
    expect(glimtRoleOf({ label: "Car mechanics", key: null }, "Car mechanics (Norway - multiple locations)")).toEqual({ role: "Car mechanics", roleKey: "car mechanics" });
  });

  it("cuts the title before the town when RecOS gave no trade, and guesses nothing", () => {
    expect(glimtRoleOf({ label: null, key: null }, "Plasterer - Trondheim").role).toBe("Plasterer");
    expect(glimtRoleOf(null, `Carpenter ${String.fromCodePoint(0x2013)} Bergen`).role).toBe("Carpenter");
    expect(glimtRoleOf(undefined, "Car mechanics (Norway - multiple locations)").role).toBe("Car mechanics");
    expect(glimtRoleOf(undefined, "Warehouse worker").roleKey).toBe("warehouse worker");
  });
});
