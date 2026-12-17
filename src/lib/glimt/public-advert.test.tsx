import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GlimtFeed } from "@/components/glimt/GlimtFeed";
import { MARKET_TEXTS } from "@/lib/market-jobs/i18n";
import type { MarketSiteCard, MarketSiteDetail } from "@/lib/market-jobs/types";
import { placeOf, plainOptions, roleLabelOf, roleOptions, type GlimtJob } from "./feed";
import { glimtMarketAdvertOf } from "./market-advert";
import { glimtFeedJobs, glimtPublicOf, publicFitFacts } from "./public-advert";
import { GLIMT_CARD_DEFAULTS, mightFit, type GlimtAnswers } from "./rules";

function card(over: Partial<MarketSiteCard> = {}): MarketSiteCard {
  return {
    id: "M-1001",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "carpenter", en: "carpenter", no: "tømrer" },
    title: "Carpenter",
    place: "Bergen",
    zone: null,
    employer: "local employer",
    pay: null,
    perks: [],
    englishWorks: true,
    experienceInsteadOfCertificate: false,
    newToday: false,
    positions: 1,
    applyBy: null,
    postedAt: "2026-12-07T08:00:00Z",
    recruitmentOnly: false,
    views: 12,
    hearts: 3,
    shares: 1,
    ...over,
  };
}

function own(id: string, engagement: GlimtJob["engagement"] = "staffing"): GlimtJob {
  return {
    ...glimtPublicOf(card({ id }), []),
    id,
    slug: `own-${id}`,
    href: `/stilling/own-${id}`,
    title: "Plasterer",
    photo: "/x.jpg",
    engagement,
    advert: undefined,
  };
}

const ANSWERS: GlimtAnswers = { trade: "Carpenter", family: null, years: "gt3", in_norway: false, d_number: false, language: "english" };

describe("Glimt feed with the public adverts (ORDER 860)", () => {
  it("holds our own jobs first, then the open public adverts newest first", () => {
    const feed = glimtFeedJobs(
      [own("a"), own("b")],
      [card({ id: "M-1", postedAt: "2026-12-01T00:00:00Z" }), card({ id: "M-2", postedAt: "2026-12-05T00:00:00Z" })],
      [],
    );
    expect(feed.map((j) => j.id)).toEqual(["a", "b", "M-2", "M-1"]);
    expect(feed.slice(2).every((j) => j.advert)).toBe(true);
    expect(feed.slice(0, 2).every((j) => !j.advert)).toBe(true);
  });

  it("leaves out an advert that closed at the source", () => {
    const feed = glimtFeedJobs([own("a")], [card({ id: "M-1" }), card({ id: "M-2", state: "closed" })], []);
    expect(feed.map((j) => j.id)).toEqual(["a", "M-1"]);
  });

  it("the counter counts both kinds", () => {
    const jobs = glimtFeedJobs([own("a")], [card({ id: "M-1" }), card({ id: "M-2" })], []);
    const html = renderToStaticMarkup(<GlimtFeed jobs={jobs} cards={GLIMT_CARD_DEFAULTS} trades={[]} pay={{ trades: {}, tax: null, eurNok: null, monthHours: null, live: false }} signInHref="/candidate-login" onClose={() => undefined} />);
    expect(html).toContain("1 of 3");
  });

  it("a public advert never gets our sign or our logo, and its button is Recommend me", () => {
    const jobs = glimtFeedJobs([], [card()], []);
    expect(jobs[0].engagement).toBeNull();
    const html = renderToStaticMarkup(<GlimtFeed jobs={jobs} cards={GLIMT_CARD_DEFAULTS} trades={[]} pay={{ trades: {}, tax: null, eurNok: null, monthHours: null, live: false }} signInHref="/candidate-login" onClose={() => undefined} />);
    expect(html).toContain("Public advert");
    expect(html).toContain("Recommend me");
    expect(html).not.toContain("We employ");
    expect(html).not.toContain("We recruit");
    expect(html).not.toMatch(/logo/i);
    expect(html).not.toContain(">Apply<");
  });

  it("shows the pay as the advert states it, else the market page's line, and the employer as the page names it", () => {
    expect(glimtPublicOf(card({ pay: "250 NOK/hour" }), []).pay).toContain("250");
    // ORDER 962: Glimt's own line; the market pages keep their words.
    expect(glimtPublicOf(card({ pay: null }), []).pay).toBe("Pay: Upon agreement");
    expect(glimtPublicOf(card({ pay: null }), []).advert?.payStated).toBe(false);
    expect(glimtPublicOf(card({ pay: "250 NOK/hour" }), []).advert?.payStated).toBe(true);
    expect(MARKET_TEXTS.en.payAgreed).toBe("Agreed with the employer");
    expect(glimtPublicOf(card(), []).employer).toBe("Local employer");
    expect(glimtPublicOf(card(), []).photo).toBe("");
  });

  it("the check gives no verdict where the advert's trade or language cannot be read", () => {
    expect(publicFitFacts(card({ englishWorks: false, norwegianRequired: undefined }), [])).toBeNull();
    expect(publicFitFacts(card({ trade: { key: "", en: "", no: "" } }), [])).toBeNull();
    const facts = publicFitFacts(card(), [{ label: "Carpenter", family: "wood" }]);
    expect(facts).toMatchObject({ trade_label: "Carpenter", trade_family: "wood", language: "english" });
    expect(mightFit(ANSWERS, facts!)).toBe(true);
    expect(publicFitFacts(card({ englishWorks: false, norwegianRequired: true }), [])?.language).toBe("norwegian");
  });

  it("Details of an advert that closed since the feed was read keeps nothing of the advert", () => {
    const detail = {
      ...card({ state: "closed" }),
      requirements: ["Trade certificate"],
      tasks: ["Framing"],
      gives: ["Good pay"],
      hours: "Full time",
      housing: { text: "Not stated", usual: null },
      travelToWork: "Not stated",
      travelToNorway: { text: "Not stated", usual: null },
      start: "As agreed",
      checkSourceUrl: "https://example.invalid/a",
      fit: [{ id: "q1", text: "Har du fagbrev?", textEn: "Do you have a trade certificate?", addable: null }],
      similar: [],
    } as MarketSiteDetail;
    const closed = glimtMarketAdvertOf(detail);
    expect(closed).toMatchObject({ state: "closed", fit: [], facts: [], sections: [], applyUrl: null });
    const open = glimtMarketAdvertOf({ ...detail, state: "open" });
    expect(open.fit[0].text).toBe("Do you have a trade certificate?");
    expect(open.sections.map((s) => s.items).flat()).toEqual(expect.arrayContaining(["Framing", "Trade certificate", "Good pay"]));
  });
});

describe("the role of a public advert and the Role picker (ORDER 956)", () => {
  const bergen = glimtPublicOf(card({ id: "M-1", place: "Bergen" }), []);
  const oslo = glimtPublicOf(card({ id: "M-2", place: "Oslo" }), []);
  const tiler = glimtPublicOf(card({ id: "M-3", place: "Stavanger", trade: { key: "tiler", en: "tiler", no: "flislegger" }, title: "Tiler" }), []);

  it("gives two adverts of one trade in two towns the same role and key, without the town", () => {
    expect(bergen.title).toContain("Bergen");
    expect(bergen.role).toBe(oslo.role);
    expect(bergen.roleKey).toBe(oslo.roleKey);
    expect(bergen.role).not.toContain("Bergen");
    expect(bergen.roleKey).toBe("carpenter");
  });

  it("lists one option per trade with its count, largest first, and keeps every town when one is chosen", () => {
    const jobs = [bergen, tiler, oslo];
    const rows = roleOptions(jobs);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ value: "carpenter", n: 2 });
    expect(rows[1]).toMatchObject({ value: "tiler", n: 1 });
    expect(rows.map((r) => r.name).join(" ")).not.toMatch(/Bergen|Oslo|Stavanger/);
    const chosen = jobs.filter((j) => j.roleKey === rows[0].value);
    expect(chosen.map((j) => j.city).sort()).toEqual(["Bergen", "Oslo"]);
    expect(roleLabelOf(jobs, "carpenter")).toBe(rows[0].name);
  });

  it("names an option as most of its jobs name the role", () => {
    const a = { ...bergen, role: "Car mechanics", roleKey: "mechanic" };
    const b = { ...oslo, role: "Car mechanic", roleKey: "mechanic" };
    const c = { ...tiler, role: "Car mechanic", roleKey: "mechanic" };
    expect(roleOptions([a, b, c])).toEqual([{ name: "Car mechanic", value: "mechanic", n: 3 }]);
  });
});

describe("an advert that names no town is not a city in the City list (DEV-CMWA7J)", () => {
  const nowhere = glimtPublicOf(card({ id: "M-9", place: null }), []);
  const bergen = glimtPublicOf(card({ id: "M-1", place: "Bergen" }), []);

  it("holds no city, and its place line is the country alone", () => {
    expect(nowhere.city).toBe("");
    expect(placeOf(nowhere)).toBe("Norway");
    expect(placeOf(bergen)).toBe("Bergen, Norway");
  });

  it("the City list offers only real towns; the advert stays under All", () => {
    const rows = plainOptions([nowhere, bergen, nowhere], (j) => j.city);
    expect(rows).toEqual([{ name: "Bergen", value: "Bergen", n: 1 }]);
    expect(rows.map((r) => r.name)).not.toContain("Norway");
  });

  describe('ORDER 962: Check the minimum under an advert without pay', () => {
    const facts = (live: boolean, building: boolean) => ({
      trades: { carpenter: { label: 'Carpenter', legalCert: null, legalNoneYear: null, legalNoneNew: null, building, month: null, slug: 'carpenter' } },
      tax: null,
      eurNok: null,
      monthHours: null,
      live,
    });
    const render = (c: MarketSiteCard, pay: ReturnType<typeof facts>, jobs: GlimtJob[] = glimtFeedJobs([], [c], [])) =>
      renderToStaticMarkup(<GlimtFeed jobs={jobs} cards={GLIMT_CARD_DEFAULTS} trades={[]} pay={pay} signInHref='/candidate-login' onClose={() => undefined} />);

    it('shows the link under the pay line of a construction advert without pay when the pay check answers', () => {
      const html = render(card({ pay: null }), facts(true, true));
      expect(html).toContain('Pay: Upon agreement');
      expect(html).toContain('Check the minimum');
    });

    it('shows no link while the pay check is not public, but keeps the pay line', () => {
      const html = render(card({ pay: null }), facts(false, true));
      expect(html).toContain('Pay: Upon agreement');
      expect(html).not.toContain('Check the minimum');
    });

    it('shows no link for a trade outside construction', () => {
      const html = render(card({ pay: null }), facts(true, false));
      expect(html).not.toContain('Check the minimum');
    });

    it('an advert that names its pay keeps its pay line and has no link', () => {
      const html = render(card({ pay: '250 NOK/hour' }), facts(true, true));
      expect(html).toContain('250');
      expect(html).not.toContain('Upon agreement');
      expect(html).not.toContain('Check the minimum');
    });

    it('our own jobs never carry the link', () => {
      const html = render(card(), facts(true, true), [own('a')]);
      expect(html).not.toContain('Check the minimum');
    });
  });
});
