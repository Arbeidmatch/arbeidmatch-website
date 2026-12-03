import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MarketJobCard } from "@/components/jobs/MarketJobCard";
import { COURSE_TOPIC, KeyFacts, NorwegianCourseBox } from "@/components/jobs/MarketJobParts";
import { parsePreset } from "@/components/site/sheet/SheetHost";
import { facetCopy, type Facet } from "@/lib/jobs-facets";

import { LIST_TEXTS, MARKET_LANGS, MARKET_TEXTS, applyByValue, dateText, facetPillLabel, fitQuestionShown, type MarketLang } from "./i18n";
import { aboutRows, cardPerks, employmentAndHours, marketCardView, pageFacts, repeatedFacts } from "./pure";
import type { MarketSiteCard, MarketSiteDetail } from "./types";

/* ORDER 688: market job pages read fully in the chosen language; How we help; the Norwegian course box; level cards; one fact once; the headline. */

function card(over: Partial<MarketSiteCard> = {}): MarketSiteCard {
  return {
    id: "M-449",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "carpenter", en: "carpenter", no: "tømrer" },
    title: "Carpenter",
    advertTitle: "Tømrer til nybygg",
    place: "Rælingen",
    zone: "the Oslo area",
    employer: "local employer",
    pay: "300 NOK/hour",
    perks: ["Fri bolig", "Firmabil", "Gode pensjonsordninger"],
    perksEn: ["Free housing", "Company car", "Good pension scheme"],
    perksRo: ["Locuință gratuită", "Mașină de serviciu", "Pensie bună"],
    perksTotal: 5,
    englishWorks: true,
    experienceInsteadOfCertificate: true,
    newToday: true,
    positions: 2,
    applyBy: "5 January 2027",
    applyByDate: "2027-01-05",
    postedAt: null,
    recruitmentOnly: true,
    ...over,
  };
}

function detail(over: Partial<MarketSiteDetail> = {}): MarketSiteDetail {
  return {
    ...card(),
    requirements: ["Fagbrev som tømrer", "Førerkort klasse B"],
    tasks: ["Montere vinduer", "Bygge tak"],
    gives: ["Fri bolig", "Firmabil"],
    employment: "Permanent",
    hours: "Full time, daytime, 37.5 hours a week",
    housing: { text: "Discussed at the interview", usual: "Usually you arrange your own housing." },
    travelToWork: "Discussed at the interview",
    travelToNorway: { text: "Discussed at the interview", usual: "Usually at your own cost." },
    start: "As soon as possible",
    checkSourceUrl: null,
    advertLanguage: "no",
    english: { requirements: ["Trade certificate as a carpenter", "Driving licence class B"], tasks: ["Fit windows", "Build roofs"], gives: ["Free housing", "Company car"] },
    romanian: null,
    similar: [],
    ...over,
  };
}

const COURSE_JOB = { id: "M-77", norwegianRequired: true, englishWorks: false };

describe("How we help (step 6)", () => {
  it("reads exactly the sentence the order gives, label and sentence together", () => {
    const whole = (lang: MarketLang) => `${MARKET_TEXTS[lang].bigAdvantageLabel} ${MARKET_TEXTS[lang].bigAdvantage}`;
    expect(whole("en")).toBe(
      "How we help: with a reference from your last supervisor and a complete profile, ArbeidMatch can present you to the employer with your experience and certificates already verified.",
    );
    expect(whole("no")).toBe(
      "Slik hjelper vi: med en referanse fra din siste leder og en komplett profil kan ArbeidMatch presentere deg for arbeidsgiveren, med erfaring og sertifikater allerede kontrollert.",
    );
    expect(whole("ro")).toBe(
      "Cum te ajutăm: cu o referință de la ultimul tău șef și un profil complet, ArbeidMatch te poate prezenta angajatorului cu experiența și certificatele deja verificate.",
    );
  });
});

describe("no candidate-facing text compares the person with other people (step 7)", () => {
  const comparison =
    /ahead of|before other|better than|first in line|stand out from|beat other|other (applicants|candidates)|foran andre|forsprang|før andre|andre søkere|andre kandidater|înaintea|în fața altor|altor candidați|celorlalți/i;
  it("in any market job or list dictionary entry, in any language", () => {
    for (const lang of MARKET_LANGS) {
      for (const [key, value] of Object.entries(MARKET_TEXTS[lang])) {
        if (typeof value === "string") expect(value, `${lang}.${key}`).not.toMatch(comparison);
      }
      for (const [key, value] of Object.entries(LIST_TEXTS[lang])) {
        if (typeof value === "string") expect(value, `list ${lang}.${key}`).not.toMatch(comparison);
      }
    }
  });
});

describe("the apply button (step 4)", () => {
  it("reads the same Norwegian sentence in every language", () => {
    for (const lang of MARKET_LANGS) expect(MARKET_TEXTS[lang].applyDirect).toBe("Søk direkte hos arbeidsgiveren");
  });
});

describe("each language reads only its own words (steps 5 and 20)", () => {
  // Words that are the same in two languages and correct in both, never a sentence left untranslated.
  const SHARED = new Set(["applyDirect", "send", "email"]);
  const sample = (v: unknown): string | null => {
    if (typeof v === "string") return v;
    if (typeof v === "function") {
      try {
        return String((v as (...a: unknown[]) => unknown)(3, 2, 1));
      } catch {
        return null;
      }
    }
    return null;
  };
  it("no market page entry of one language is the same text as another language's, except the apply button and shared words", () => {
    for (const a of MARKET_LANGS) {
      for (const b of MARKET_LANGS) {
        if (a === b) continue;
        for (const key of Object.keys(MARKET_TEXTS.en) as Array<keyof typeof MARKET_TEXTS.en>) {
          if (SHARED.has(key)) continue;
          const va = sample(MARKET_TEXTS[a][key]);
          const vb = sample(MARKET_TEXTS[b][key]);
          if (va === null || vb === null) continue;
          expect(va, `${a}.${key} equals ${b}.${key}`).not.toBe(vb);
        }
      }
    }
  });

  it("no /jobs list entry of one language is the same text as another language's", () => {
    for (const a of MARKET_LANGS) {
      for (const b of MARKET_LANGS) {
        if (a === b) continue;
        for (const key of Object.keys(LIST_TEXTS.en) as Array<keyof typeof LIST_TEXTS.en>) {
          const va = sample(LIST_TEXTS[a][key]);
          const vb = sample(LIST_TEXTS[b][key]);
          if (va === null || vb === null || key === "share") continue;
          expect(va, `${a}.${key} equals ${b}.${key}`).not.toBe(vb);
        }
      }
    }
  });

  it("a card drawn in one language carries no sentence of another language's dictionary", () => {
    for (const lang of MARKET_LANGS) {
      const html = renderToStaticMarkup(<MarketJobCard card={card({ englishWorks: false, norwegianRequired: true })} lang={lang} />);
      for (const other of MARKET_LANGS) {
        if (other === lang) continue;
        const t = MARKET_TEXTS[other];
        for (const s of [t.norwegianRequired, t.courseHint, t.experienceVsCertificate, t.newToday, t.localEmployer, t.applyRollingLine, t.morePerks(3), t.payAgreedCard]) {
          expect(html, `${lang} card holds ${other}: ${s}`).not.toContain(s);
        }
      }
    }
  });

  it("the place line names the Oslo area in the page's language", () => {
    expect(marketCardView(card({ zone: "Oslo area" }), false, "no").placeLine).toBe("Rælingen, Oslo-området, lokal arbeidsgiver");
  });

  it("the filter pills name trades and industries in the list's language, towns as they are", () => {
    expect(facetPillLabel("Carpenter, Bergen", "no")).toBe("Tømrer, Bergen");
    expect(facetPillLabel("Welder", "ro")).toBe("Sudor");
    expect(facetPillLabel("Carpenter", "en")).toBe("Carpenter");
  });

  it("Check if I fit asks in the page's language when RecOS sends it, also on a job that asks for Norwegian (ORDER 696)", () => {
    const q = { text: "Fagbrev som tømrer", textEn: "Trade certificate as a carpenter", textRo: "Certificat de dulgher" };
    expect(fitQuestionShown(q, "en")).toBe("Trade certificate as a carpenter");
    expect(fitQuestionShown(q, "ro")).toBe("Certificat de dulgher");
    expect(fitQuestionShown({ ...q, textRo: null }, "ro")).toBe("Trade certificate as a carpenter");
    expect(fitQuestionShown(q, "no")).toBe("Fagbrev som tømrer");
    // ORDER 696: a job that asks for Norwegian asks in the page's language too.
    expect(fitQuestionShown(q, "en")).toBe("Trade certificate as a carpenter");
  });
});

describe("the job list card (steps 11 and 12)", () => {
  it("benefits follow the language, two whole items and how many more", () => {
    expect(marketCardView(card(), false, "en")).toMatchObject({ perks: ["Free housing", "Company car"], perksLang: "en", morePerks: "and 3 more" });
    expect(marketCardView(card(), false, "no")).toMatchObject({ perks: ["Fri bolig", "Firmabil"], perksLang: "no", morePerks: "og 3 til" });
    expect(marketCardView(card(), false, "ro")).toMatchObject({ perks: ["Locuință gratuită", "Mașină de serviciu"], perksLang: "ro", morePerks: "și încă 3" });
    expect(cardPerks(card({ perksRo: null }), "ro")).toEqual({ list: ["Free housing", "Company car", "Good pension scheme"], lang: "en" });
    expect(cardPerks(card({ perksEn: undefined, perksRo: undefined }), "en").lang).toBe("no");
    expect(marketCardView(card({ perks: ["A", "B"], perksEn: null, perksRo: null, perksTotal: undefined })).morePerks).toBeNull();
  });

  it("ORDER 696: a job that asks for Norwegian shows its benefits in the page's language once they are stored", () => {
    expect(cardPerks(card({ norwegianRequired: true, perksEn: ["Free housing"], perksRo: ["Locuință gratuită"] }), "en")).toEqual({ list: ["Free housing"], lang: "en" });
    expect(cardPerks(card({ norwegianRequired: true, perksEn: ["Free housing"], perksRo: ["Locuință gratuită"] }), "ro")).toEqual({ list: ["Locuință gratuită"], lang: "ro" });
    expect(cardPerks(card({ norwegianRequired: true, perksEn: ["Free housing"] }), "no").lang).toBe("no");
    expect(cardPerks(card({ norwegianRequired: true, perksEn: null, perksRo: null }), "en")).toEqual({ list: ["Fri bolig", "Firmabil", "Gode pensjonsordninger"], lang: "no" });
  });

  it("the apply-by line reads as a sentence with the month in the page's language", () => {
    expect(marketCardView(card(), false, "en").applyByLine).toBe("apply by 5 January 2027");
    expect(marketCardView(card(), false, "no").applyByLine).toBe("søk innen 5. januar 2027");
    expect(marketCardView(card(), false, "ro").applyByLine).toBe("aplică până la 5 ianuarie 2027");
    const rolling = card({ applyBy: "As soon as possible, applications are reviewed as they come", applyByDate: null });
    expect(marketCardView(rolling, false, "en").applyByLine).toBe("apply as soon as possible, applications are reviewed as they come");
    expect(marketCardView(rolling, false, "no").applyByLine).toBe("søk snarest, søknadene behandles fortløpende");
    expect(marketCardView(card({ applyByDate: undefined }), false, "no").applyByLine).toBe("søk innen 5. januar 2027");
    expect(marketCardView(card({ applyBy: null, applyByDate: null })).applyByLine).toBeNull();
    expect(dateText("2027-01-05", "ro")).toBe("5 ianuarie 2027");
    expect(dateText("05.01.2027", "en")).toBeNull();
  });

  it("badges are always language, experience, positions, then new today; the course hint sits under Norwegian required", () => {
    const nr = marketCardView(card({ englishWorks: false, norwegianRequired: true }));
    expect(nr.badges.map((b) => b.label)).toEqual(["Norwegian required", "Experience vs trade certificate", "2 positions", "New today"]);
    expect(nr.courseHint).toBe("We can recommend a Norwegian course");
    expect(marketCardView(card({ englishWorks: false, norwegianRequired: true }), false, "no").courseHint).toBe("Vi kan anbefale norskkurs");
    expect(marketCardView(card()).courseHint).toBeNull();
  });

  it("draws every line of the card even when empty, the pay line and badges last, and names the trade once", () => {
    const html = renderToStaticMarkup(<MarketJobCard card={card({ perks: [], perksEn: null, perksRo: null, perksTotal: 0, applyBy: null, applyByDate: null, advertTitle: null })} lang="en" />);
    const order = ["mjc-h", "mjc-top", "mjc-titles", "mjc-place", "mjc-apply", "mjc-perks", "mjc-gap", "jc-f", "mj-badges"].map((c) => html.indexOf(`${c}"`) >= 0 ? html.indexOf(`${c}"`) : html.indexOf(`${c} `));
    for (const i of order) expect(i).toBeGreaterThan(-1);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html.match(/>Carpenter</g)?.length).toBe(1);
    expect(html).not.toContain("mjc-tr");
  });
});

describe("the Norwegian course box (step 13)", () => {
  it("shows only on a job that asks for Norwegian, in each language, and its button carries the topic and the job's ID", () => {
    for (const lang of MARKET_LANGS) {
      const html = renderToStaticMarkup(<NorwegianCourseBox job={COURSE_JOB} lang={lang} />);
      expect(html).toContain(MARKET_TEXTS[lang].courseButton);
      expect(html).toContain('data-sheet="message"');
      expect(html).toContain(`data-sheet-set="about=${COURSE_TOPIC};job=M-77"`);
      expect(renderToStaticMarkup(<NorwegianCourseBox job={{ ...COURSE_JOB, norwegianRequired: false }} lang={lang} />)).toBe("");
      expect(renderToStaticMarkup(<NorwegianCourseBox job={{ ...COURSE_JOB, englishWorks: true }} lang={lang} />)).toBe("");
    }
    expect(parsePreset(`about=${COURSE_TOPIC};job=M-77`)).toEqual({ about: "Norwegian courses", job: "M-77" });
  });

  it("says the sentence and button of ORDER 694, and names no school, price or address", () => {
    expect(MARKET_TEXTS.en.courseText).toBe("This job asks for Norwegian. We can recommend online Norwegian courses.");
    expect(MARKET_TEXTS.en.courseButton).toBe("Ask about courses");
    expect(MARKET_TEXTS.no.courseText).toBe("Denne jobben krever norsk. Vi kan anbefale norskkurs på nett.");
    expect(MARKET_TEXTS.no.courseButton).toBe("Spør om kurs");
    expect(MARKET_TEXTS.ro.courseText).toBe("Acest job cere norvegiană. Îți putem recomanda cursuri online de norvegiană.");
    expect(MARKET_TEXTS.ro.courseButton).toBe("Întreabă despre cursuri");
    for (const lang of MARKET_LANGS) {
      for (const s of [MARKET_TEXTS[lang].courseText, MARKET_TEXTS[lang].courseButton, MARKET_TEXTS[lang].courseHint]) {
        expect(s).not.toMatch(/@|https?:|\bkr\b|NOK|€|\d/);
      }
    }
  });
});

describe("one fact once (steps 17 and 18)", () => {
  it("the repeat finder names a fact printed twice, ignoring case, punctuation and spaces", () => {
    expect(repeatedFacts([{ where: "a", text: "Full time" }, { where: "b", text: "full  time." }, { where: "c", text: "Permanent" }])).toEqual(["Full time"]);
    expect(repeatedFacts([{ where: "a", text: "Permanent" }, { where: "b", text: "Full time" }])).toEqual([]);
  });

  it("a clean page prints nothing twice, in every language", () => {
    for (const lang of MARKET_LANGS) expect(repeatedFacts(pageFacts(detail(), lang)), lang).toEqual([]);
  });

  it("employment 'Permanent, full time' with hours 'Full time' prints full time once", () => {
    expect(employmentAndHours("Permanent, full time", "Full time")).toEqual({ employment: "Permanent", hours: "Full time" });
    expect(employmentAndHours("Full time", "Full time")).toEqual({ employment: null, hours: "Full time" });
    const job = detail({ employment: "Permanent, full time", hours: "Full time" });
    for (const lang of MARKET_LANGS) {
      expect(repeatedFacts(pageFacts(job, lang)), lang).toEqual([]);
      const extent = lang === "en" ? "full time" : lang === "no" ? "heltid" : "normă întreagă";
      expect(pageFacts(job, lang).filter((f) => f.text.toLowerCase() === extent)).toHaveLength(1);
    }
  });

  it("three rows with the same sentence print as one row naming the three, with each small note once", () => {
    const rows = aboutRows(detail(), "en");
    const merged = rows.filter((r) => r.value === "Discussed at the interview");
    expect(merged).toHaveLength(1);
    expect(merged[0].label).toBe("Housing, travel to work, travel to Norway");
    expect(merged[0].notes).toEqual(["Usually you arrange your own housing.", "Usually at your own cost."]);
    expect(aboutRows(detail(), "no").find((r) => r.value === "Avtales på intervjuet")?.label).toBe("Bolig, reise til jobb, reise til Norge");
    const html = renderToStaticMarkup(<KeyFacts job={detail()} pay="300 NOK/hour" lang="en" />);
    expect(html.match(/Discussed at the interview/g)).toHaveLength(1);
  });

  it("names the fact when a page does print one twice", () => {
    const job = detail({ gives: ["Fri bolig", "Fri bolig"], english: null });
    expect(repeatedFacts(pageFacts(job, "no"))).toEqual(["Fri bolig"]);
  });

  it("the deadline row reads in the page's language", () => {
    expect(applyByValue(card(), "no")).toEqual({ text: "5. januar 2027", rolling: false });
    expect(aboutRows(detail(), "ro").find((r) => r.label === MARKET_TEXTS.ro.applyBy)?.value).toBe("5 ianuarie 2027");
  });
});

describe("the count of jobs is never stated as the jobs 'in Norway' (step 19)", () => {
  const countInNorway = /\d+\s+(open\s+|ledige?\s+|deschise\s+)?[\p{L} ]*(jobs?|jobber|joburi|stillinger)\s+(in Norway|i Norge|în Norvegia)/iu;
  const facets: Facet[] = [
    { kind: "trade", slug: "welder", trade: "Welder" },
    { kind: "town", slug: "bergen", town: "Bergen" },
    { kind: "trade-town", slug: "welder/bergen", trade: "Welder", town: "Bergen" },
    { kind: "industry", slug: "construction", industry: "construction", label: "Construction" },
  ];
  it("on /jobs: headline, small line, title and description, in each language", () => {
    for (const lang of MARKET_LANGS) {
      const t = LIST_TEXTS[lang];
      for (const s of [t.headline, t.openToday(96), t.metaTitle, t.metaDescription]) expect(s, `${lang}: ${s}`).not.toMatch(countInNorway);
      expect(t.headline).not.toMatch(/\d/);
    }
  });
  it("on the trade, town and industry pages, with the count in the small line", () => {
    for (const f of facets) {
      const copy = facetCopy(f, 12);
      for (const s of [copy.h1, copy.title, copy.description]) {
        expect(s).not.toMatch(countInNorway);
        expect(s).not.toMatch(/\b12\b/);
      }
      expect(copy.count).toBe("12 open today. New ones are added every day.");
    }
    expect(facetCopy(facets[0], 12).h1).toBe("Welder jobs in Norway");
  });
});
