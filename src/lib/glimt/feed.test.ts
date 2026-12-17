import { describe, expect, it } from "vitest";
import { cityOptions, cityParts, countryName, glimtRoleOf, jobsMatching, roleOptions, type GlimtJob } from "./feed";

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

describe("filter lists count only the jobs the other filters leave (DEV-RK943C)", () => {
  const job = (id: string, role: string, city: string, industry = "CONSTRUCTION") => ({ id, role, roleKey: role.toLowerCase(), city, industry }) as unknown as GlimtJob;
  const jobs = [job("1", "Cleaner", "Trondheim"), job("2", "Cleaner", "Asker"), job("3", "Driver", "Asker"), job("4", "Welder", "Trondheim", "INDUSTRY")];
  const none = { city: null, role: null, industry: null };

  it("with Trondheim chosen, the Role list offers only roles found in Trondheim", () => {
    const base = jobsMatching(jobs, { ...none, city: "Trondheim" }, "role");
    expect(roleOptions(base).map((r) => [r.name, r.n])).toEqual([["Cleaner", 1], ["Welder", 1]]);
  });

  it("the City list ignores the chosen city but keeps the chosen role", () => {
    expect(jobsMatching(jobs, { ...none, city: "Trondheim", role: "cleaner" }, "city").map((j) => j.id)).toEqual(["1", "2"]);
  });

  it("the feed applies every filter and the fit check", () => {
    expect(jobsMatching(jobs, { ...none, city: "Trondheim", industry: "INDUSTRY" }).map((j) => j.id)).toEqual(["4"]);
    expect(jobsMatching(jobs, none, null, (j) => j.id !== "1").map((j) => j.id)).toEqual(["2", "3", "4"]);
  });
});

// His words, 17 December 2026: Choose a city lists one town per row, never a mix of towns.
describe("cityOptions", () => {
  const j = (id: string, city: string) => ({ id, role: "Carpenter", roleKey: "carpenter", city, industry: "CONSTRUCTION" }) as unknown as GlimtJob;
  const jobs = [j("1", "Oslo"), j("2", "Nordre Follo, Oslo"), j("3", "Asker, Bærum, Nordre Follo, Ullensaker, Oslo"), j("4", "Bergen")];

  it("one row per town, counted in every job that names it", () => {
    const rows = cityOptions(jobs);
    expect(rows.map((r) => r.name)).toEqual(["Oslo", "Nordre Follo", "Asker", "Bergen", "Bærum", "Ullensaker"]);
    expect(rows.find((r) => r.name === "Oslo")?.n).toBe(3);
    expect(rows.every((r) => !r.name.includes(","))).toBe(true);
  });

  it("choosing a town keeps every job that names it", () => {
    expect(jobsMatching(jobs, { city: "Nordre Follo", role: null, industry: null }).map((x) => x.id)).toEqual(["2", "3"]);
    expect(cityParts("Moss og Sarpsborg")).toEqual(["Moss", "Sarpsborg"]);
  });
});
