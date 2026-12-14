import { describe, expect, it } from "vitest";

import {
  LIST_TEXTS,
  MARKET_LANGS,
  MARKET_TEXTS,
  fitQuestionText,
  fixedPhrase,
  floorLevelText,
  floorSourceText,
  marketLangHref,
  parseMarketLang,
  payText,
  tradeName,
} from "./i18n";
import { marketCardView } from "./pure";
import type { MarketSiteCard } from "./types";

function card(over: Partial<MarketSiteCard> = {}): MarketSiteCard {
  return {
    id: "M-7",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "carpenter", en: "carpenter", no: "tømrer" },
    title: "Carpenter",
    place: "Rælingen",
    zone: "Oslo area",
    employer: "local employer",
    pay: null,
    perks: [],
    englishWorks: true,
    experienceInsteadOfCertificate: true,
    newToday: false,
    positions: 2,
    applyBy: null,
    postedAt: null,
    recruitmentOnly: true,
    ...over,
  };
}

describe("market job language (rule 7)", () => {
  it("reads ?lang=, English when absent or unknown", () => {
    expect(parseMarketLang(undefined)).toBe("en");
    expect(parseMarketLang("de")).toBe("en");
    expect(parseMarketLang("NO")).toBe("no");
    expect(parseMarketLang("nb")).toBe("no");
    // Romanian is no longer offered (14 December 2026): an old lang=ro address opens the English page.
    expect(parseMarketLang(["ro", "en"])).toBe("en");
    expect(parseMarketLang("ro")).toBe("en");
    expect(MARKET_LANGS).toEqual(["en", "no"]);
  });

  it("keeps English on the bare path", () => {
    expect(marketLangHref("/jobs/m/M-7", "en")).toBe("/jobs/m/M-7");
    expect(marketLangHref("/jobs/m/M-7", "ro")).toBe("/jobs/m/M-7?lang=ro");
  });

  it("keeps a search on /jobs when the language changes", () => {
    expect(marketLangHref("/jobs?search=welder", "no")).toBe("/jobs?search=welder&lang=no");
    expect(marketLangHref("/jobs?search=welder", "en")).toBe("/jobs?search=welder");
  });

  it("writes the /jobs list in all three languages; the headline names the work and the count stands under it (ORDER 688)", () => {
    const keys = Object.keys(LIST_TEXTS.en).sort();
    for (const lang of MARKET_LANGS) expect(Object.keys(LIST_TEXTS[lang]).sort()).toEqual(keys);
    expect(LIST_TEXTS.en.headline).toBe("Jobs in Norway for skilled trades");
    expect(LIST_TEXTS.en.openToday(96)).toBe("96 open today. New ones are added every day.");
    expect(LIST_TEXTS.no.headline).toBe("Jobber i Norge for fagfolk");
    expect(LIST_TEXTS.no.openToday(96)).toBe("96 ledige i dag. Nye legges til hver dag.");
    expect(LIST_TEXTS.ro.headline).toBe("Joburi în Norvegia pentru meseriași");
    expect(LIST_TEXTS.ro.openToday(96)).toBe("96 deschise azi. Se adaugă altele în fiecare zi.");
    expect(LIST_TEXTS.en.matching(1)).toBe("1 matching job");
    expect(LIST_TEXTS.ro.matching(1)).toBe("1 rezultat");
    const dash = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);
    for (const lang of MARKET_LANGS) {
      for (const value of Object.values(LIST_TEXTS[lang])) {
        if (typeof value === "string") expect(value).not.toMatch(dash);
      }
    }
  });

  it("has every text in all three languages", () => {
    const keys = Object.keys(MARKET_TEXTS.en).sort();
    for (const lang of MARKET_LANGS) expect(Object.keys(MARKET_TEXTS[lang]).sort()).toEqual(keys);
  });

  it("says fagbrev only in Norwegian and certificat de calificare in Romanian (rule 17)", () => {
    const flat = (lang: "en" | "no" | "ro") => JSON.stringify(MARKET_TEXTS[lang]);
    expect(flat("en")).not.toMatch(/fagbrev/i);
    expect(flat("ro")).not.toMatch(/fagbrev/i);
    expect(MARKET_TEXTS.no.experienceVsCertificate).toContain("fagbrev");
    expect(MARKET_TEXTS.ro.experienceVsCertificate).toContain("certificatului de calificare");
    expect(MARKET_TEXTS.en.experienceVsCertificate).toBe("Experience vs trade certificate");
  });

  it("never names the source of the advert", () => {
    for (const lang of MARKET_LANGS) expect(JSON.stringify(MARKET_TEXTS[lang])).not.toMatch(/nav\.no|arbeidsplassen/i);
  });

  it("ORDER 619: the apply button reads Norwegian on every page language", () => {
    for (const lang of MARKET_LANGS) expect(MARKET_TEXTS[lang].applyDirect).toBe("Søk direkte hos arbeidsgiveren");
  });

  it("translates the fixed phrases RecOS writes, and leaves the advert's own words", () => {
    expect(fixedPhrase("Discussed at the interview", "no")).toBe("Avtales på intervjuet");
    expect(fixedPhrase("Discussed at the interview", "ro")).toBe("Se discută la interviu");
    expect(fixedPhrase("Discussed at the interview", "en")).toBe("Discussed at the interview");
    expect(fixedPhrase("07:00-15:00, mandag til fredag", "ro")).toBe("07:00-15:00, mandag til fredag");
  });

  it("translates the facts reader's start, hours and apply-by lines and the zone, never half", () => {
    expect(fixedPhrase("Full time, daytime, weekdays, 37.5 hours a week", "no")).toBe("Heltid, dagtid, ukedager, 37,5 timer i uken");
    expect(fixedPhrase("Daytime, weekdays", "ro")).toBe("Ziua, în zilele lucrătoare");
    expect(fixedPhrase("March, 6 months, can be extended", "ro")).toBe("Martie, 6 luni, se poate prelungi");
    expect(fixedPhrase("As soon as possible", "no")).toBe("Snarest mulig");
    expect(fixedPhrase("1 December 2026", "no")).toBe("1. desember 2026");
    expect(fixedPhrase("1 December 2026", "ro")).toBe("1 decembrie 2026");
    expect(fixedPhrase("the Oslo area", "no")).toBe("Oslo-området");
    expect(fixedPhrase("the Oslo area", "ro")).toBe("zona Oslo");
    expect(fixedPhrase("Full time, 3 shifts a day", "ro")).toBe("Full time, 3 shifts a day");
  });

  it("writes the pay and the legal minimum in the chosen language", () => {
    expect(payText("Starting 276.48 NOK/hour", "no")).toBe("Fra 276,48 NOK/time");
    expect(payText("Starting 276.48 NOK/hour", "ro")).toBe("De la 276,48 NOK/oră");
    expect(payText("45 000-50 000 NOK/month", "ro")).toBe("45 000-50 000 NOK/lună");
    expect(payText("Starting 276.48 NOK/hour", "en")).toBe("Starting 276.48 NOK/hour");
    expect(floorLevelText("Legal minimum pay in construction.", "no")).toBe("Allmenngjort minstelønn i bygg.");
    expect(floorSourceText("Arbeidstilsynet, minimum pay in construction, valid from 1 July 2026", "ro")).toBe(
      "Arbeidstilsynet, salariul minim în construcții, valabil din 1 iulie 2026",
    );
    expect(floorSourceText("Arbeidstilsynet, minimum pay in construction, valid from 1 July 2026", "no")).toBe(
      "Arbeidstilsynet, minstelønn i bygg, gjelder fra 1. juli 2026",
    );
  });

  it("asks the added Norwegian question in the chosen language", () => {
    const q = "Do you speak Norwegian or another Scandinavian language?";
    expect(fitQuestionText(q, "no")).toBe("Snakker du norsk eller et annet skandinavisk språk?");
    expect(fitQuestionText("Fagbrev som tømrer", "ro")).toBe("Fagbrev som tømrer");
  });

  it("names the trade in the chosen language, English when Romanian has no name", () => {
    expect(tradeName({ key: "carpenter", en: "carpenter", no: "tømrer" }, "no")).toBe("tømrer");
    expect(tradeName({ key: "carpenter", en: "carpenter", no: "tømrer" }, "ro")).toBe("tâmplar-dulgher");
    expect(tradeName({ key: "unknown", en: "rigger", no: "rigger" }, "ro")).toBe("rigger");
  });

  it("draws the card in the chosen language and keeps the language on its link", () => {
    const v = marketCardView(card(), false, "no");
    expect(v.title).toBe("Tømrer");
    expect(v.placeLine).toBe("Rælingen, Oslo-området, lokal arbeidsgiver");
    expect(v.href).toBe("/jobs/m/M-7?lang=no");
    expect(v.tradeNo).toBe("");
    expect(v.badges.map((b) => b.label)).toEqual(["Engelsk holder", "Erfaring i stedet for fagbrev", "2 stillinger"]);
    const ro = marketCardView(card({ pay: "250 NOK/hour" }), false, "ro");
    expect(ro.pay).toBe("250 NOK/oră");
    expect(ro.idLine).toBe("ID job M-7");
    expect(marketCardView(card({ zone: "the Oslo area", applyBy: "1 December 2026" }), false, "ro")).toMatchObject({
      placeLine: "Rælingen, zona Oslo, angajator local",
      applyBy: "1 decembrie 2026",
      applyByLine: "aplică până la 1 decembrie 2026",
    });
    expect(marketCardView(card()).href).toBe("/jobs/m/M-7");
  });
});
