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
  it("8 December 2026: the stored English on every page, whatever its language; no Romanian, no Norwegian of ours", () => {
    const shown = { words: english, shown: "translation", wordsLang: "en", note: "translation" };
    expect(advertFor(job, "en")).toEqual(shown);
    expect(advertFor(job, "ro")).toEqual(shown);
    expect(advertFor(job, "no")).toEqual(shown);
  });

  it("ORDER 688: Romanian falls back to the English, then to the employer's words; never a coming state", () => {
    expect(advertFor({ ...original, english }, "ro")).toEqual({ words: english, shown: "translation", wordsLang: "en", note: "translation" });
    expect(advertFor({ ...original, english: null, romanian }, "en")).toEqual({ words: original, shown: "original", wordsLang: "no", note: "ownWords" });
    expect(advertFor({ ...original }, "ro").wordsLang).toBe("no");
  });

  it("ORDER 696: a job that asks for Norwegian shows the stored English, the stored Romanian and its own Norwegian", () => {
    const nr = { ...job, norwegianRequired: true };
    expect(advertFor(nr, "en")).toMatchObject({ words: english, wordsLang: "en", note: "translation" });
    expect(advertFor(nr, "ro")).toMatchObject({ words: english, wordsLang: "en", note: "translation" });
    expect(advertFor(nr, "no")).toMatchObject({ words: english, wordsLang: "en", note: "translation" });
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

  it("Romanian page (8 December 2026): the English under the Romanian note and headings, never the stored Romanian", () => {
    const html = render(job, "ro");
    expect(html).toContain("The employer offers free housing");
    expect(html).not.toContain("Angajatorul oferă locuință gratuită");
    expect(html).toContain(escape(MARKET_TEXTS.ro.translationNote));
    expect(html).toContain("Ce oferă angajatorul");
    expect(html).toContain("Ce cere angajatorul");
    expect(html).toContain("Munca");
    expect(html).toContain('lang="en"');
    expect(html).toContain(job.checkSourceUrl);
  });

  it("Norwegian page (8 December 2026): the English with the translation note and the link to the employer's advert at the source", () => {
    const html = render(job, "no");
    expect(html).toContain("The employer offers free housing");
    expect(html).not.toContain("Vi tilbyr fri bolig");
    expect(html).not.toContain("Arbeidsgiverens egne ord");
    expect(html).toContain(escape(MARKET_TEXTS.no.translationNote));
    expect(html).toContain(job.checkSourceUrl);
    expect(html).toContain("Dette tilbyr arbeidsgiveren");
    expect(html).toContain("Dette ber arbeidsgiveren om");
    expect(html).toContain("Arbeidet");
    expect(html).toContain('lang="en"');
  });

  it("ORDER 688: with no translation stored, the employer's words show with no line over them (ORDER 694), nothing about a translation", () => {
    for (const lang of ["en", "ro"] as const) {
      const html = render({ ...job, english: null, romanian: null }, lang);
      expect(html).toContain("Fagbrev som sveiser");
      expect(html).not.toContain('class="mj-adnote"');
      expect(html).not.toMatch(/own words|egne ord|cuvintele proprii/i);
      expect(html).not.toContain(escape(MARKET_TEXTS[lang].translationNote));
      expect(html).toContain('lang="nb"');
    }
  });

  it("ORDER 696: a job that asks for Norwegian prints its stored English under English headings, and its own words only until a version is stored", () => {
    const stored = render({ ...job, norwegianRequired: true }, "en");
    expect(stored).toContain("The employer offers free housing");
    expect(stored).toContain("What the employer offers");
    expect(stored).not.toContain("Vi tilbyr");
    expect(render({ ...job, norwegianRequired: true }, "ro")).toContain("The employer offers free housing");
    expect(render({ ...job, norwegianRequired: true }, "no")).toContain("The employer offers free housing");
    const en = render({ ...job, norwegianRequired: true, english: null, romanian: null }, "en");
    expect(en).toContain("Vi tilbyr fri bolig");
    expect(en).toContain("What the employer offers");
    expect(en).not.toContain("The employer offers free housing");
    const ro = render({ ...job, norwegianRequired: true, english: null, romanian: null }, "ro");
    expect(ro).toContain("Fagbrev som sveiser");
    expect(ro).toContain("Ce cere angajatorul");
  });

  it("ORDER 688: an advert the employer wrote in English shows no line about language on any page", () => {
    const written = { id: "M-42", ...english, english, romanian: null, advertLanguage: "en" as const, checkSourceUrl: null };
    for (const lang of ["en", "no", "ro"] as const) {
      const html = render(written, lang);
      expect(html).toContain("The employer offers free housing");
      expect(html).toContain('lang="en"');
      expect(html).not.toContain('class="mj-adnote"');
    }
    // 8 December 2026: a stored Romanian of an English advert is not shown; the page keeps the employer's English, with no note.
    const ro = render({ ...written, romanian }, "ro");
    expect(ro).toContain("The employer offers free housing");
    expect(ro).not.toContain('class="mj-adnote"');
  });

  it("ORDER 688: no dictionary entry or rendered advert says a translation is on its way", () => {
    const coming = /on its way|coming soon|kommer snart|pe drum|translation is not ready|not translated yet/i;
    for (const lang of ["en", "no", "ro"] as const) {
      for (const [key, value] of Object.entries(MARKET_TEXTS[lang])) {
        if (typeof value === "string") expect(value, `${lang}.${key}`).not.toMatch(coming);
      }
      for (const j of [job, { ...job, english: null, romanian: null }, { ...job, norwegianRequired: true }]) expect(render(j, lang)).not.toMatch(coming);
    }
    expect(Object.keys(MARKET_TEXTS.en)).not.toContain("translationComing");
  });

  it("says the disclaimer in his words in every language", () => {
    expect(MARKET_TEXTS.en.translationNote).toBe("This is a translation of the employer's Norwegian advert. If the translation differs, the original advert prevails.");
    expect(MARKET_TEXTS.no.translationNote).toBe("Dette er en oversettelse av arbeidsgiverens norske annonse. Ved avvik gjelder den originale annonsen.");
    expect(MARKET_TEXTS.ro.translationNote).toContain("prevalează anunțul original");
  });

  it("no heading or line on a market job says you get, we offer or we", () => {
    for (const lang of ["en", "no", "ro"] as const) {
      const t = MARKET_TEXTS[lang];
      for (const s of [t.employerOffers, t.employerAsks, t.theWork, t.aboutPosition, t.translationNote, t.translationNoteOther]) {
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
