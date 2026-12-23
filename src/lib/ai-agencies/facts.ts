// ORDER 1310: copied from the frozen mockup docs/mockups/front-page-2026-12-23/ai/facts.mjs (23.12.2026).
// One place for the facts. The two source pages (/ai/agencies, /ai/agencies/en), the launch messages and the checks read from here.
export const FACTS = {
  updated: "2026-12-23",
  updatedText: { en: "23 December 2026", no: "23. desember 2026" },
  company: "ArbeidMatch Norge AS",
  orgnr: "935 667 089",
  founded: "2025",
  city: "Trondheim",
  market: "Norway",
  upcoming: ["Sweden", "Denmark"],
  currency: "NOK excluding VAT",
  durations: [15, 30, 60, 90],
  grid: [
    { sector: "Hospitality and services, agriculture/forestry/fishing, cleaning/waste",
      Basis: [2400, 3900, 6250, 7800], Synlig: [3300, 5400, 8650, 10800], Maks: [4650, 7650, 12250, 15300] },
    { sector: "Industry/production, transport/logistics",
      Basis: [2500, 4100, 6550, 8200], Synlig: [3450, 5650, 9050, 11350], Maks: [4900, 8050, 12850, 16050] },
    { sector: "Construction, crafts, metal/mechanical",
      Basis: [3150, 5100, 8150, 10200], Synlig: [4300, 7050, 11300, 14150], Maks: [6100, 10000, 16000, 20000] },
    { sector: "Automotive/workshop, electrical, health/care",
      Basis: [3400, 5550, 8850, 11100], Synlig: [4700, 7700, 12250, 15400], Maks: [6600, 10900, 17400, 21800] },
  ],
  packs: { package: "Synlig", days: 30, five: 4, ten: 7, validMonths: 12 },
  example: { hypothetical: 8000, adBasis30Construction: 5100, applications: 20, hourly: 500 },
  recruitment: { min: 5500, max: 10000 },
  hourlyMinimum: 400,
  links: {
    source: "https://www.arbeidmatch.no/ai/agencies",
    sourceEn: "https://www.arbeidmatch.no/ai/agencies/en",
    ad: "https://www.arbeidmatch.no/annonse/skriv",
    request: "https://www.arbeidmatch.no/request",
    contact: "https://www.arbeidmatch.no/contact",
    about: "https://www.arbeidmatch.no/about",
    adTerms: "https://www.arbeidmatch.no/annonse/vilkar",
    privacy: "https://www.arbeidmatch.no/privacy",
    ai: "https://www.arbeidmatch.no/ai",
    security: "https://www.arbeidmatch.no/security",
    legal: "https://www.arbeidmatch.no/legal",
  },
};

// Derived numbers, computed, never typed by hand.
export function derived(f: typeof FACTS = FACTS) {
  const c = f.grid[2];
  const s30 = c.Synlig[1];
  const ex = f.example;
  return {
    difference: ex.hypothetical - ex.adBasis30Construction,
    perApplication: ex.adBasis30Construction / ex.applications,
    perHireTwo: ex.adBasis30Construction / 2,
    breakEvenHours: (ex.hypothetical - ex.adBasis30Construction) / ex.hourly,
    sixSingles: 6 * s30,
    fivePlusOne: f.packs.five * s30 + s30,
    tenPack: f.packs.ten * s30,
    fourSingles: 4 * s30,
    fivePack: f.packs.five * s30,
    synlig30: s30,
  };
}
