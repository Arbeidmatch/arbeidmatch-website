import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdvertText } from "./AdvertText";
import { MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { advertFor } from "@/lib/market-jobs/pure";

const original = { requirements: ["Fagbrev som sveiser"], tasks: ["Utføre inspeksjoner offshore"], gives: ["Vi tilbyr fri bolig"] };
const english = { requirements: ["Trade certificate as a welder"], tasks: ["Carry out inspections offshore"], gives: ["The employer offers free housing"] };
const romanian = { requirements: ["Certificat de sudor"], tasks: ["Inspecții offshore"], gives: ["Angajatorul oferă locuință gratuită"] };
const job = { id: "M-41", ...original, english, romanian, checkSourceUrl: "https://arbeidsplassen.nav.no/stillinger/stilling/x" };

function escape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");
}
const render = (j: object, lang: MarketLang) => renderToStaticMarkup(createElement(AdvertText, { job: j as typeof job, lang }));

describe("the advert's words follow the page's one language (ORDER 659)", () => {
  it("are the stored English on an English page, the stored Romanian on a Romanian page, the original on a Norwegian page", () => {
    expect(advertFor(job, "en")).toEqual({ words: english, shown: "translation" });
    expect(advertFor(job, "ro")).toEqual({ words: romanian, shown: "translation" });
    expect(advertFor(job, "no")).toEqual({ words: original, shown: "original" });
  });

  it("show the original with the coming line, never a mix, while the translation is not stored", () => {
    expect(advertFor({ ...original, english: null, romanian }, "en")).toEqual({ words: original, shown: "coming" });
    expect(advertFor({ ...original, english }, "ro")).toEqual({ words: original, shown: "coming" });
    expect(advertFor({ ...original }, "en").shown).toBe("coming");
  });
});

describe("the advert block", () => {
  it("English page: the English, the translation note, the source link, the employer headings, no language buttons", () => {
    const html = render(job, "en");
    expect(html).toContain("The employer offers free housing");
    expect(html).not.toContain("Vi tilbyr");
    expect(html).toContain(escape(MARKET_TEXTS.en.translationNote));
    expect(html).toContain(job.checkSourceUrl);
    expect(html).toContain("What the employer offers");
    expect(html).toContain("What the employer asks for");
    expect(html).toContain("The work");
    expect(html).not.toContain("<button");
  });

  it("Romanian page: the Romanian under the Romanian note and headings", () => {
    const html = render(job, "ro");
    expect(html).toContain("Angajatorul oferă locuință gratuită");
    expect(html).toContain(escape(MARKET_TEXTS.ro.translationNote));
    expect(html).toContain("Ce oferă angajatorul");
    expect(html).toContain("Ce cere angajatorul");
    expect(html).toContain("Munca");
    expect(html).toContain('lang="ro"');
    expect(html).toContain(job.checkSourceUrl);
  });

  it("Norwegian page: the employer's own words under the one line that says so, no translation note", () => {
    const html = render(job, "no");
    expect(html).toContain("Vi tilbyr fri bolig");
    expect(html).toContain("Arbeidsgiverens egne ord");
    expect(html).toContain("Dette tilbyr arbeidsgiveren");
    expect(html).toContain("Dette ber arbeidsgiveren om");
    expect(html).toContain("Arbeidet");
    expect(html).not.toContain(escape(MARKET_TEXTS.no.translationNote));
    expect(html).toContain('lang="nb"');
  });

  it("shows the original and the coming line, in the page's language, when no translation is stored", () => {
    for (const lang of ["en", "ro"] as const) {
      const html = render({ ...job, english: null, romanian: null }, lang);
      expect(html).toContain("Fagbrev som sveiser");
      expect(html).toContain(escape(MARKET_TEXTS[lang].translationComing));
      expect(html).not.toContain(escape(MARKET_TEXTS[lang].translationNote));
    }
  });

  it("says the disclaimer in his words in every language", () => {
    expect(MARKET_TEXTS.en.translationNote).toBe("This is a translation of the employer's Norwegian advert. If the translation differs, the original advert prevails.");
    expect(MARKET_TEXTS.no.translationNote).toBe("Dette er en oversettelse av arbeidsgiverens norske annonse. Ved avvik gjelder den originale annonsen.");
    expect(MARKET_TEXTS.ro.translationNote).toContain("prevalează anunțul original");
  });

  it("no heading or line on a market job says you get, we offer or we", () => {
    for (const lang of ["en", "no", "ro"] as const) {
      const t = MARKET_TEXTS[lang];
      for (const s of [t.employerOffers, t.employerAsks, t.theWork, t.ownWords, t.translationNote, t.translationComing]) {
        expect(s).not.toMatch(/you get|dette får du|ce primești|\bwe\b|\bvi\b|\bnoi\b/i);
      }
    }
  });
});

describe("what the market job page itself says", () => {
  it("never says or implies that ArbeidMatch offers the job or employs", () => {
    const offending = /\bwe (offer|employ|hire|are hiring|are looking)|vi (tilbyr|ansetter|ser etter)|oferim|angajăm|căutăm/i;
    for (const lang of ["en", "no", "ro"] as const) {
      for (const [key, value] of Object.entries(MARKET_TEXTS[lang])) {
        if (typeof value === "string") expect(value, `${lang}.${key}`).not.toMatch(offending);
      }
    }
  });
});
