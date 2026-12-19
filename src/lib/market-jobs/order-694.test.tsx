import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdvertText } from "@/components/jobs/AdvertText";
import { MarketReactions, PayQuestions } from "@/components/jobs/MarketJobClient";
import { KeyFacts } from "@/components/jobs/MarketJobParts";

import { MARKET_LANGS, MARKET_TEXTS, type MarketLang } from "./i18n";
import { keyFactRows, minimumAnswer, pageFacts, photoPosition, repeatedFacts, typicalAnswer } from "./pure";
import type { MarketSiteDetail } from "./types";

/* ORDER 694: the market job page reads key facts first, each action once, reactions follow the screen, pay questions, photo frame. */

function detail(over: Partial<MarketSiteDetail> = {}): MarketSiteDetail {
  return {
    id: "M-561",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "carpenter", en: "carpenter", no: "tømrer" },
    title: "Carpenter",
    advertTitle: null,
    place: "Ringerike",
    zone: "the Oslo area",
    employer: "local employer",
    pay: null,
    payFloor: {
      label: "Agreed with the employer",
      level: "By law, pay in construction is at least 250.63 NOK/hour.",
      rate: 250.63,
      sector: "construction",
      source: { text: "Arbeidstilsynet, minimum pay in construction, valid from 6 November 2026", url: "https://www.arbeidstilsynet.no/minstelonn" },
    },
    perks: [],
    englishWorks: false,
    norwegianRequired: true,
    experienceInsteadOfCertificate: false,
    newToday: false,
    positions: 3,
    applyBy: "As soon as possible, applications are reviewed as they come",
    applyByDate: null,
    postedAt: null,
    recruitmentOnly: true,
    views: 12,
    hearts: 4,
    shares: 2,
    requirements: ["Fagbrev som tømrer"],
    tasks: ["Bygge eneboliger"],
    gives: ["Gode kolleger"],
    prose: { about: ["Vi søker tømrere."], tasks: [], requirements: [], gives: [] },
    employment: "Permanent",
    hours: "Full time",
    housing: { text: "Provided", usual: null },
    travelToWork: "Discussed at the interview",
    travelToNorway: { text: "Discussed at the interview", usual: "Usually at your own cost." },
    start: "By agreement",
    checkSourceUrl: null,
    advertLanguage: "no",
    english: null,
    romanian: null,
    typical: {
      median: 47940,
      lower: 43840,
      upper: 52840,
      year: 2025,
      source: { text: "Statistics Norway, table 11418", url: "https://www.ssb.no/statbank/table/11418" },
      plural: { en: "carpenters", no: "tømrere" },
    },
    similar: [],
    ...over,
  };
}

const PAGE = readFileSync(join(process.cwd(), "src/app/jobs/m/[id]/page.tsx"), "utf8");

describe("the order of the blocks (step 2)", () => {
  it("band, Key facts, the advert with Report this advert under it (8 December 2026), the course box, How we recommend, Where, More jobs", () => {
    const at = (s: string) => {
      const i = PAGE.indexOf(s, PAGE.indexOf('<section className={`dark band'));
      expect(i, s).toBeGreaterThan(0);
      return i;
    };
    const order = ["<KeyFacts", "<AdvertText", "t.jobIdFrom(job.id)", "<ReportAdvert", "<NorwegianCourseBox", 'data-key="help"', 'data-key="where"', 'data-key="more"'].map(at);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("the band keeps only Recruitment as a badge; Hide and About the job are gone", () => {
    expect(PAGE).not.toContain("v.badges");
    expect(PAGE).not.toContain("AboutTheJob");
    expect(PAGE).not.toContain("MarketActionRail");
    for (const lang of MARKET_LANGS) expect(Object.keys(MARKET_TEXTS[lang])).not.toContain("hide");
  });

  it("each action once per width: the side card on a computer, the inline card and the bar below it", () => {
    const side = PAGE.slice(PAGE.indexOf('<aside className="mj-side"'), PAGE.indexOf("</aside>"));
    // ORDER 695: the button is CheckIfIFitButton, and Recommend me is no longer beside it.
    expect(side.match(/<CheckIfIFitButton /g)).toHaveLength(1);
    expect(side).not.toContain("<RecommendButton");
    expect(side).toContain('payButton("btn ghost")');
    expect(side).toContain("{applyButton}");
    const inline = PAGE.slice(PAGE.indexOf("mj-acts mj-acts-in"), PAGE.indexOf("<AdvertText"));
    expect(inline).not.toContain("checkIfIFit");
    expect(inline).toContain("{applyButton}");
    const bar = PAGE.slice(PAGE.indexOf('<div className="jobbar">'));
    expect(bar.match(/<CheckIfIFitButton /g)).toHaveLength(1);
    expect(bar).not.toContain("applyButton");
  });

  it("the apply button keeps its Norwegian label in every language", () => {
    for (const lang of MARKET_LANGS) expect(MARKET_TEXTS[lang].applyDirect).toBe("Søk direkte hos arbeidsgiveren");
  });
});

describe("Key facts (step 3)", () => {
  it("rows in the order Housing, Start, Employment, Hours, Language, Positions, Apply by, Travel", () => {
    const rows = keyFactRows(detail(), "en");
    expect(rows.map((r) => r.label)).toEqual(["Housing", "Start", "Employment", "Hours", "Language", "Positions", "Apply by", "Travel"]);
    expect(rows.find((r) => r.label === "Travel")).toEqual({ label: "Travel", value: "Travel to work and travel to Norway: discussed at the interview", notes: ["Usually at your own cost."] });
    expect(rows.find((r) => r.label === "Apply by")).toEqual({ label: "Apply by", value: "As soon as possible", notes: ["Applications are reviewed as they come"] });
    expect(rows.find((r) => r.label === "Language")?.value).toBe("Norwegian required");
    expect(rows.find((r) => r.label === "Positions")?.value).toBe("3");
  });

  it("a job without stated housing merges it with travel, at the housing row's place", () => {
    const rows = keyFactRows(detail({ housing: { text: "Discussed at the interview", usual: "Usually you arrange your own housing." } }), "en");
    expect(rows[0]).toEqual({
      label: "Housing, travel to work, travel to Norway",
      value: "Discussed at the interview",
      notes: ["Usually you arrange your own housing.", "Usually at your own cost."],
    });
    expect(rows.map((r) => r.label)).not.toContain("Travel");
  });

  it("English works is the language row; no row when the advert says neither", () => {
    expect(keyFactRows(detail({ englishWorks: true, norwegianRequired: false }), "en").find((r) => r.label === "Language")?.value).toBe("English works");
    expect(keyFactRows(detail({ norwegianRequired: false }), "en").map((r) => r.label)).not.toContain("Language");
  });

  it("the card draws Pay first, every row once, in the three languages", () => {
    for (const lang of MARKET_LANGS) {
      const html = renderToStaticMarkup(<KeyFacts job={detail()} pay={MARKET_TEXTS[lang].payAgreed} lang={lang} />);
      expect(html.indexOf(`<dt>${MARKET_TEXTS[lang].pay}</dt>`)).toBeGreaterThan(0);
      expect(html.indexOf(`<dt>${MARKET_TEXTS[lang].pay}</dt>`)).toBeLessThan(html.indexOf(`<dt>${MARKET_TEXTS[lang].housing}</dt>`));
      expect(html).toContain(MARKET_TEXTS[lang].keyFacts);
    }
  });

  it("nothing on the page is printed twice (the ORDER 688 check)", () => {
    for (const lang of MARKET_LANGS) {
      expect(repeatedFacts(pageFacts(detail(), lang)), lang).toEqual([]);
      expect(repeatedFacts(pageFacts(detail({ housing: { text: "Discussed at the interview", usual: null } }), lang)), lang).toEqual([]);
    }
  });
});

describe("the two pay questions (step 4)", () => {
  it("minimum first, then typical, both closed on load", () => {
    const html = renderToStaticMarkup(<PayQuestions minimum={minimumAnswer(detail(), "en")} typical={typicalAnswer(detail(), "en")} lang="en" />);
    expect(html.indexOf("What is the legal minimum?")).toBeLessThan(html.indexOf("What is typical?"));
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(html.match(/class="mj-ans" hidden=""/g)).toHaveLength(2);
  });

  it("the answers say the figure, one sentence and the source", () => {
    expect(minimumAnswer(detail(), "en")).toEqual({
      figure: "250.63 NOK/hour",
      sentence: "The lowest pay the law allows in construction.",
      source: { text: "Arbeidstilsynet, minimum pay in construction, valid from 6 November 2026", url: "https://www.arbeidstilsynet.no/minstelonn" },
    });
    expect(typicalAnswer(detail(), "en")).toEqual({
      figure: "47 940 NOK/month",
      sentence: "Typical for carpenters in Norway, before tax. Half earn between 43 840 and 52 840.",
      source: { text: "Statistics Norway, table 11418, 2025", url: "https://www.ssb.no/statbank/table/11418" },
    });
    expect(typicalAnswer(detail(), "no")?.sentence).toBe("Vanlig for tømrere i Norge, før skatt. Halvparten tjener mellom 43 840 og 52 840.");
    expect(typicalAnswer(detail(), "ro")?.sentence).toContain("meseria de tâmplar-dulgher");
  });

  it("a question whose figure RecOS does not send is not drawn", () => {
    const noTypical = renderToStaticMarkup(<PayQuestions minimum={minimumAnswer(detail(), "en")} typical={typicalAnswer(detail({ typical: null }), "en")} lang="en" />);
    expect(noTypical).not.toContain("What is typical?");
    expect(noTypical).toContain("What is the legal minimum?");
    expect(minimumAnswer(detail({ pay: "300 NOK/hour" }), "en")).toBeNull();
    expect(minimumAnswer(detail({ payFloor: null }), "en")).toBeNull();
    expect(typicalAnswer(detail({ typical: undefined }), "en")).toBeNull();
    expect(typicalAnswer(detail({ typical: { ...detail().typical!, lower: 50000 } }), "en")).toBeNull();
    expect(renderToStaticMarkup(<PayQuestions minimum={null} typical={null} lang="en" />)).toBe("");
  });
});

describe("the advert (step 9)", () => {
  it("has no own-words label; About the position, The work, asks, offers in that order", () => {
    for (const lang of MARKET_LANGS) {
      const t = MARKET_TEXTS[lang];
      const html = renderToStaticMarkup(<AdvertText job={detail()} lang={lang} />);
      expect(html).not.toMatch(/own words|egne ord|cuvintele proprii/i);
      const order = [t.aboutPosition, t.theWork, t.employerAsks, t.employerOffers].map((s) => html.indexOf(`>${s}</summary>`));
      expect(order.every((i) => i > 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(html).not.toContain("mj-chips");
    }
  });
});

describe("the course box (step 10)", () => {
  it("no word school in any language on the site's course texts", () => {
    const school = /school|skole|școal|scoal/i;
    for (const lang of MARKET_LANGS) for (const s of [MARKET_TEXTS[lang].courseText, MARKET_TEXTS[lang].courseButton, MARKET_TEXTS[lang].courseHint]) expect(s).not.toMatch(school);
    for (const f of ["src/components/site/candidates/CandidateSupport.tsx", "src/components/site/candidates/ForCandidates.tsx"]) {
      expect(readFileSync(join(process.cwd(), f), "utf8")).not.toMatch(school);
    }
  });
});

describe("the reactions (step 7)", () => {
  it("Interested with hearts, Keep, Pass, Send with shares; no Hide", () => {
    for (const lang of MARKET_LANGS as readonly MarketLang[]) {
      const t = MARKET_TEXTS[lang];
      const html = renderToStaticMarkup(<MarketReactions id="M-561" title="Carpenter" hearts={4} shares={2} lang={lang} />);
      const order = [t.interested, t.keep, t.pass, t.send].map((s) => html.indexOf(`>${s}</span>`));
      expect(order.every((i) => i > 0), lang).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(html).toContain('class="mj-rn">4<');
      expect(html).toContain('class="mj-rn">2<');
    }
    expect(renderToStaticMarkup(<MarketReactions id="M-1" title="x" lang="en" />)).not.toContain("mj-rn");
  });
});

describe("the photo frame (step 11)", () => {
  it("the focus point is kept inside the frame; the test photo needs a private test job", () => {
    expect(photoPosition({ focusX: 120, focusY: -5 })).toBe("100% 0%");
    expect(PAGE).toContain('job.privateTest && query.testphoto === "1" ? TEST_PHOTO : photoOf(job.photo)');
  });

  it("with a photo the title sits on it and the band holds only the back link and language", () => {
    const band = PAGE.slice(PAGE.indexOf('<section className={`dark band'), PAGE.indexOf('<section className="sec">', PAGE.indexOf('<section className={`dark band')));
    expect(band).toContain("{photo ? null : (");
    const main = PAGE.slice(PAGE.indexOf('<div className="mj-main">'), PAGE.indexOf("<KeyFacts"));
    expect(main).toContain('className="mj-photo"');
    expect(main).toContain("{heading}");
  });
});
