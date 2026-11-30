import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdvertText } from "./AdvertText";
import { MARKET_TEXTS } from "@/lib/market-jobs/i18n";
import { advertWordsFor, readAdvertChoice } from "@/lib/market-jobs/pure";

const original = { requirements: ["Fagbrev som sveiser"], tasks: ["Utføre inspeksjoner offshore"], gives: ["Fri bolig"] };
const english = { requirements: ["Trade certificate as a welder"], tasks: ["Carry out inspections offshore"], gives: ["Free housing"] };
const job = { id: "M-41", ...original, english, checkSourceUrl: "https://arbeidsplassen.nav.no/stillinger/stilling/x" };

function escape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");
}

describe("the advert's words (ORDER 600)", () => {
  it("are English by default, with the original Norwegian on request", () => {
    expect(advertWordsFor(job, "en")).toMatchObject({ showing: "en", englishReady: true, words: english });
    expect(advertWordsFor(job, "no")).toMatchObject({ showing: "no", words: original });
  });

  it("stay Norwegian, with English not choosable, while the translation is not ready", () => {
    expect(advertWordsFor({ ...original, english: null }, "en")).toMatchObject({ showing: "no", englishReady: false, words: original });
    expect(advertWordsFor({ ...original }, "en").showing).toBe("no");
  });

  it("keeps only a Norwegian choice from the session; anything else is English", () => {
    expect(readAdvertChoice("no")).toBe("no");
    expect(readAdvertChoice("en")).toBe("en");
    expect(readAdvertChoice(null)).toBe("en");
    expect(readAdvertChoice("de")).toBe("en");
  });
});

describe("the advert block", () => {
  it("opens in English with the translation note beside it and a link to the original", () => {
    for (const lang of ["en", "no", "ro"] as const) {
      const html = renderToStaticMarkup(createElement(AdvertText, { job, lang }));
      expect(html).toContain("Trade certificate as a welder");
      expect(html).not.toContain("Fagbrev som sveiser");
      expect(html).toContain(escape(MARKET_TEXTS[lang].translationNote));
      expect(html).toContain(job.checkSourceUrl);
      expect(html).toMatch(/aria-pressed="true"[^>]*>English|aria-pressed="true"[^>]*>Engelsk|aria-pressed="true"[^>]*>Englez/);
      expect(html).toContain(escape(MARKET_TEXTS[lang].advertNorwegian));
    }
  });

  it("shows the Norwegian, a disabled English and the coming line when no translation is stored", () => {
    const html = renderToStaticMarkup(createElement(AdvertText, { job: { ...job, english: null }, lang: "en" }));
    expect(html).toContain("Fagbrev som sveiser");
    expect(html).toMatch(/<button type="button" aria-pressed="false" disabled="">English/);
    expect(html).toContain(escape(MARKET_TEXTS.en.translationComing));
    expect(html).not.toContain(escape(MARKET_TEXTS.en.translationNote));
  });

  it("says the disclaimer in his words in every language", () => {
    expect(MARKET_TEXTS.en.translationNote).toBe("This is a translation of the employer's Norwegian advert. If the translation differs, the original advert prevails.");
    expect(MARKET_TEXTS.no.translationNote).toBe("Dette er en oversettelse av arbeidsgiverens norske annonse. Ved avvik gjelder den originale annonsen.");
    expect(MARKET_TEXTS.ro.translationNote).toContain("prevalează anunțul original");
  });
});
