import { describe, expect, it } from "vitest";
import { fixedPhrase, floorLawText, MARKET_TEXTS } from "./i18n";
import { advertFor, isEmptyAdvert } from "./pure";

/* ORDER 660: the pay block in words, the legal minimum only in the small sentence, and the whole advert. */

describe("the pay block", () => {
  it("the headline without pay in the advert is words in every language", () => {
    expect(MARKET_TEXTS.en.payAgreed).toBe("Agreed with the employer");
    expect(MARKET_TEXTS.no.payAgreed).toBe("Avtales med arbeidsgiveren");
    expect(MARKET_TEXTS.ro.payAgreed).toBe("Se stabilește cu angajatorul");
    for (const lang of ["en", "no", "ro"] as const) {
      expect(MARKET_TEXTS[lang].payAgreed).not.toMatch(/\d/);
      expect(MARKET_TEXTS[lang].payAgreedCard).not.toMatch(/\d/);
    }
  });

  it("the legal minimum is one sentence of the small text, in the three languages", () => {
    const floor = { sector: "construction", rate: 250.63 };
    expect(floorLawText(floor, "en")).toBe("By law, pay in construction is at least 250.63 NOK/hour.");
    expect(floorLawText(floor, "no")).toBe("Etter loven er lønnen i bygg minst 250,63 kr/time.");
    expect(floorLawText(floor, "ro")).toBe("Prin lege, salariul în construcții este de cel puțin 250,63 NOK/oră.");
    expect(MARKET_TEXTS.en.paySetter).toBe("The employer sets the pay by experience and qualifications.");
    expect(MARKET_TEXTS.no.paySetter).toBe("Arbeidsgiveren fastsetter lønnen etter erfaring og kvalifikasjoner.");
    expect(MARKET_TEXTS.ro.paySetter).toBe("Angajatorul stabilește salariul după experiență și calificări.");
  });

  it("no figure when RecOS did not confirm the trade (no sector), or sends no minimum", () => {
    expect(floorLawText({ rate: 254.27 }, "en")).toBeNull();
    expect(floorLawText(null, "no")).toBeNull();
    expect(floorLawText({ sector: "electrical work" }, "ro")).toBeNull();
  });
});

describe("the advert's own fields", () => {
  it("kind of employment and start in the page's language", () => {
    expect(fixedPhrase("Permanent, full time", "no")).toBe("Fast, heltid");
    expect(fixedPhrase("Seasonal, part time", "ro")).toBe("Sezonier, normă parțială");
    expect(fixedPhrase("By agreement", "no")).toBe("Etter avtale");
  });
});

describe("the whole advert", () => {
  const prose = { about: ["Vi søker en tømrer."], tasks: ["Arbeidet er variert."], requirements: [], gives: [] };
  const job = { requirements: [], tasks: [], gives: [], prose };

  it("an advert of paragraphs only is not empty", () => {
    expect(isEmptyAdvert({ requirements: [], tasks: [], gives: [], prose })).toBe(false);
    expect(isEmptyAdvert({ requirements: [], tasks: [], gives: [] })).toBe(true);
  });

  it("the Norwegian page shows the paragraphs; a translation without them is not used (ORDER 688: no coming state)", () => {
    expect(advertFor(job, "no").words.prose).toEqual(prose);
    const old = { requirements: ["x"], tasks: [], gives: [] };
    expect(advertFor({ ...job, english: old }, "en")).toMatchObject({ shown: "original", wordsLang: "no", note: "ownWords" });
    const full = { requirements: [], tasks: [], gives: [], prose: { about: ["The employer is looking for a carpenter."], tasks: ["The work is varied."], requirements: [], gives: [] } };
    const shown = advertFor({ ...job, english: full }, "en");
    expect(shown.shown).toBe("translation");
    expect(shown.words.prose?.about).toEqual(["The employer is looking for a carpenter."]);
  });
});
