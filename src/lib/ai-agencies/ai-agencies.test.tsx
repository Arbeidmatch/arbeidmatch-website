import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AgencySourcePage, { agencySourceMetadata } from "@/components/ai-agencies/AgencySourcePage";

import { derived, FACTS as F } from "./facts";
import { ASSISTANTS, LAUNCH, launchUrl } from "./launch";

/**
 * ORDER 1310: the checks of the frozen mockup's ai/build.mjs, kept as a test.
 * No number the fact list does not hold, no "per person / per ansatt / per
 * hode", no "sourcing", no confirmation-period days, every launch URL under
 * 2000 characters. Since 24.12.2026 the launch message makes the agency's
 * assistant ask what people the agency needs for its clients, offer only our
 * options with their prices, and give one link for the choice; nothing
 * invented, no e-mails.
 */

const D = derived();

function pageText(lang: "no" | "en"): string {
  return renderToStaticMarkup(<AgencySourcePage lang={lang} />)
    .replace(/<style[\s\S]*?<\/style>/, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&apos;/g, "'");
}

const allowed = new Set<number>();
F.grid.forEach((g) => (["Basis", "Synlig", "Maks"] as const).forEach((p) => g[p].forEach((v) => allowed.add(v))));
[F.example.hypothetical, F.recruitment.min, F.recruitment.max, F.hourlyMinimum, F.example.hourly, D.difference, D.perApplication, D.perHireTwo, D.sixSingles, D.fivePlusOne, D.tenPack, D.fourSingles, D.fivePack, 2016, 2025, 2026, 25, 17, 20, 30, 14, 12, 15, 60, 90, 19, 140, 200, 4000, 9100, 1100].forEach((v) =>
  allowed.add(v),
);

const TEXTS: Array<[string, string]> = [
  ["launch-en", LAUNCH.en],
  ["launch-no", LAUNCH.no],
  ["source-no", pageText("no")],
  ["source-en", pageText("en")],
];

describe("the AI source pages and launch messages (ORDER 1310)", () => {
  for (const [label, text] of TEXTS) {
    it(`${label}: holds no number outside the fact list`, () => {
      const nums = (text.match(/\b\d[\d ]{2,}\d\b|\b\d{3,5}\b/g) || []).map((s) => Number(s.replace(/ /g, ""))).filter((v) => v >= 100 && v < 100000);
      const unknown = nums.filter((v) => !allowed.has(v) && !/^(935|667|089)$/.test(String(v)));
      expect(unknown).toEqual([]);
    });

    it(`${label}: never prices per person, per ansatt or per hode`, () => {
      const cleaned = text.replace(
        /never per person|never per person, per employee|per employee \("per ansatt"\)|per head\.|minimum volume of \d+ hours per person|\d+ hours per person|timer per person|minimum is \d+ hours per person|applies per person/gi,
        "",
      );
      expect(cleaned).not.toMatch(/per (person|ansatt|hode|head|employee)\b/i);
    });

    it(`${label}: never mentions sourcing`, () => {
      expect(text).not.toMatch(/sourcing/i);
    });

    it(`${label}: never states confirmation-period days`, () => {
      expect(text).not.toMatch(/confirmation[^.]{0,40}\b\d+\s*(days?|dager)|bekreftelses[^.]{0,40}\b\d+\s*dager/i);
    });
  }

  it("keeps every launch URL under 2000 characters", () => {
    for (const lang of ["no", "en"] as const) for (const a of ASSISTANTS) expect(launchUrl(a.base, lang).length, `${lang} ${a.name}`).toBeLessThan(2000);
  });

  it("asks the agency's need, promotes our job ads and recruitment with why they pay off, one link per choice, no e-mails", () => {
    for (const lang of ["no", "en"] as const) {
      const m = LAUNCH[lang];
      for (const n of ["1.", "2.", "3.", "A.", "B."]) expect(m, `${lang} ${n}`).toMatch(new RegExp(`^${n.replace(".", "\\.")} `, "m"));
      for (const link of ["arbeidmatch.no/annonse/skriv", "arbeidmatch.no/request"]) expect(m, `${lang} ${link}`).toContain(link);
      expect(m, lang).not.toMatch(/paste|lim inn|#utkast|our clients|kundene våre|kundeoppdrag|client orders/i);
    }
    expect(LAUNCH.en).toMatch(/2 to 4 numbered choices/);
    expect(LAUNCH.en).toMatch(/the one ordering from ArbeidMatch Norge AS\. Speak to us, the agency, as our adviser: show why its job ads and recruitment pay off for us/);
    expect(LAUNCH.no).toMatch(/den som bestiller hos ArbeidMatch Norge AS\. Snakk til oss, byrået, som rådgiver: vis hvorfor annonsene og rekrutteringen lønner seg for oss/);
    expect(LAUNCH.en).toMatch(/never invent prices, numbers or promises, and write no e-mails or letters for us/);
    expect(LAUNCH.no).toMatch(/2 til 4 nummererte valg/);
    expect(LAUNCH.no).toMatch(/dikt aldri opp priser, tall eller løfter, og skriv ingen e-post eller brev for oss/);
  });

  it("points the Norwegian message at /ai/agencies and the English one at /ai/agencies/en", () => {
    expect(LAUNCH.no).toContain("https://www.arbeidmatch.no/ai/agencies ");
    expect(LAUNCH.en).toContain("https://www.arbeidmatch.no/ai/agencies/en ");
  });

  it("opens the five assistants in the owner's order, each with its own address", () => {
    expect(ASSISTANTS.map((a) => a.name)).toEqual(["ChatGPT", "Claude", "Perplexity", "Mistral Vibe", "Grok"]);
    expect(launchUrl(ASSISTANTS[0].base, "no")).toBe(`https://chatgpt.com/?q=${encodeURIComponent(LAUNCH.no)}`);
  });

  it("names no competitor or other job portal", () => {
    for (const [label, text] of TEXTS) expect(text, label).not.toMatch(/finn\.no|\bnav\b|indeed|linkedin|jobbnorge|stepstone|eures/i);
  });

  it("publishes only the founding sentence until the owner supplies the founders' text", () => {
    expect(pageText("en")).toContain("ArbeidMatch Norge AS was founded in Trondheim in 2025.");
    expect(pageText("no")).toContain("ArbeidMatch Norge AS ble stiftet i Trondheim i 2025.");
    for (const lang of ["no", "en"] as const) expect(pageText(lang)).not.toMatch(/WITHHELD|HOLDT TILBAKE|\bBoth have\b|\bBegge vet\b/);
  });

  it("links the two pages to each other: canonical and hreflang", () => {
    const no = agencySourceMetadata("no");
    const en = agencySourceMetadata("en");
    expect(no.alternates?.canonical).toBe("https://www.arbeidmatch.no/ai/agencies");
    expect(en.alternates?.canonical).toBe("https://www.arbeidmatch.no/ai/agencies/en");
    expect(no.alternates?.languages).toEqual({ nb: "https://www.arbeidmatch.no/ai/agencies", en: "https://www.arbeidmatch.no/ai/agencies/en" });
    expect(no.robots).toMatchObject({ index: true });
  });
});
