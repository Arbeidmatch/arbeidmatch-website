import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");

/** The advert form at /annonse/skriv is the approved new look (ORDER 1275, increment 7). */
describe("the advert form page", () => {
  const page = read("public", "annonse-form", "index.html");

  it("is the new look built from the approved mockup, with the live form's links", () => {
    expect(page).toContain("<title>Ny stillingsannonse - ArbeidMatch</title>");
    expect(page).toContain("window.__v4keeper");
    expect(page).toContain("window.__v4query = location.search;");
    expect(page).toContain("/api/annonse/ai?utkast=");
    expect(page).toContain("/annonse/min-side?koble=");
    expect(page).toContain("/annonse-form/ny/lists.json");
  });

  it("carries every added string in Swedish, Danish and English", () => {
    const tr = JSON.parse(read("scripts", "annonse-form-v4-tr.json")) as Record<string, Record<string, string>>;
    const { _parts: parts, ...whole } = tr;
    for (const set of [whole, parts as unknown as Record<string, Record<string, string>>]) {
      for (const [no, v] of Object.entries(set)) {
        for (const l of ["se", "dk", "en"]) expect(v[l], `${l}: ${no}`).toBeTruthy();
      }
    }
    expect(page).toContain("window.__trHas=");
    expect(page).toContain(JSON.stringify("Koble til ArbeidMatch"));
  });

  it("opens each assistant's own add-connector page with its real menu names", () => {
    expect(page).toContain("const ADDURL={Claude:'https://claude.ai/customize/connectors',ChatGPT:'https://chatgpt.com/plugins'};");
    expect(page).toContain("Trykk «+ Add» og velg «Add custom connector».");
    expect(page).toContain("Trykk «+» og velg «Add custom MCP server».");
    // The old steps of the mockup (a Developer mode ChatGPT no longer needs) are gone from the how-to.
    expect(page).not.toContain("slå på utviklermodus (Developer mode).\",");
  });
});
