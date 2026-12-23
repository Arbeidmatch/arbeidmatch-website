import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { JobItems } from "./JobItems";
import { DEFAULT_VIEW, parseListView } from "./ListViewSwitch";
import type { IndexEntry, OwnRow } from "@/lib/market-jobs/job-index";
import type { MarketSiteCard } from "@/lib/market-jobs/types";

/**
 * ORDER 709: market jobs in Cards drawn as our own job cards, from the mockup he
 * approved on 2 December 2026 (RecOS docs/mockups/market-job-cards-2026-12-02).
 */
const PHOTO = "https://ats.example/storage/v1/object/public/ats-branding/social/trade-photos/carpenter.webp";

const card = (over: Partial<MarketSiteCard> = {}): MarketSiteCard => ({
  id: "M-561",
  kind: "market",
  state: "open",
  privateTest: false,
  trade: { key: "carpenter", en: "carpenter", no: "tømrer" },
  title: "Carpenter",
  advertTitle: null,
  place: "Oslo",
  zone: "the Oslo area",
  employer: "local employer",
  pay: null,
  perks: [],
  englishWorks: false,
  norwegianRequired: false,
  experienceInsteadOfCertificate: false,
  newToday: false,
  positions: 2,
  applyBy: "17 December 2026",
  applyByDate: "2026-12-17",
  postedAt: null,
  recruitmentOnly: false,
  views: 4,
  hearts: 1,
  shares: 0,
  photo: { url: PHOTO, focusX: 50, focusY: 40 },
  ...over,
});

const own: OwnRow = {
  id: "job-1",
  title: "Plasterer - Trondheim",
  title_en: null,
  trade_no: "Pusser (murpuss)",
  category: "Construction",
  location: "Trondheim",
  country: "Norway",
  tradeName: "Plasterer",
  hourly_rate_offer: 297,
  accommodation_provided: false,
  public_requires_norwegian: false,
  public_requires_dsb: false,
  industry: null,
  engagement: "staffing",
  published_at: null,
  created_at: null,
  public_views: 150,
  public_likes: 0,
  public_shares: 1,
  href: "/stilling/plasterer-trondheim",
  image: "/images/jobs/plasterer.jpg",
  rate: "297 NOK/hour",
};

const html = (entries: IndexEntry[], view: "list" | "cards" | "compact" = "cards", lang: "en" | "no" | "ro" = "en") =>
  renderToStaticMarkup(<JobItems entries={entries} view={view} lang={lang} />);

/** Each card's own markup, the Share window left out. */
const cards = (out: string) => out.replace(/<dialog.*?<\/dialog>/gs, "").split('<div class="jv-it">').slice(1);

describe("ORDER 709: one kind of card in Cards", () => {
  it("our own card and a market card are drawn by the same frame, Share beside each", () => {
    const [ours, market] = cards(html([{ kind: "own", job: own }, { kind: "market", card: card() }]));
    for (const c of [ours, market]) {
      expect(c).toMatch(/^<div class="jc-staff"><a class="jc" href="[^"]+"><img class="jc-ph"/);
      expect(c).toMatch(/<span class="jc-b"><span class="eb"[^>]*>Construction<\/span><h3[^>]*>[^<]+<\/h3><span class="jc-no">/);
      expect(c).toContain('class="btn ghost jc-share"');
      expect(c).toContain('<span class="jc-f">');
    }
  });

  it("a market card: Trade - Place, the Norwegian word, the place and the local employer, EU/EEA and the positions, the counts, the apply-by line", () => {
    const [c] = cards(html([{ kind: "market", card: card() }]));
    expect(c).toContain("<h3>Carpenter - Oslo</h3>");
    expect(c).toContain('<span class="jc-no">Norwegian: <span lang="nb">Tømrer</span></span>');
    expect(c).toContain("<p>Oslo, the Oslo area · Local employer</p>");
    expect(c).toContain('<span class="jc-m">EU/EEA · 2 positions</span>');
    expect(c).toContain('aria-label="4 views, 1 like, 0 shares"');
    expect(c).toMatch(/<span class="jc-f"><span>Apply by 17 December 2026<\/span>/);
  });

  it("the pay when the advert states it takes the apply-by line's place", () => {
    const [c] = cards(html([{ kind: "market", card: card({ pay: "260-300 NOK/hour" }) }]));
    expect(c).toMatch(/<span class="jc-f"><span>260-300 NOK\/hour<\/span>/);
  });

  it("Norwegian required with the course line when the advert asks for Norwegian", () => {
    const [c] = cards(html([{ kind: "market", card: card({ norwegianRequired: true }) }]));
    expect(c).toContain('<span class="mj-badge navy">Norwegian required</span><span class="mjc-hint">We can recommend a Norwegian course</span>');
  });

  it("the employer line of a market job never says ArbeidMatch, in any language", () => {
    for (const lang of ["en", "no", "ro"] as const) {
      const [c] = cards(html([{ kind: "market", card: card() }], "cards", lang));
      expect(c).not.toMatch(/ArbeidMatch/i);
    }
  });
});

describe("ORDER 709: the photo slot", () => {
  it("a market job of a trade in the library shows its photo with the focus point", () => {
    const [c] = cards(html([{ kind: "market", card: card() }]));
    expect(c).toContain(`<img class="jc-ph" src="${PHOTO}" alt="" loading="eager" fetchPriority="high" style="object-position:50% 40%"/>`); // ORDER 1067: the first card loads at once
  });

  it("a trade without a photo shows its icon on the navy gradient: the hammer for a building trade, the wrench otherwise", () => {
    const [carpenter] = cards(html([{ kind: "market", card: card({ photo: null }) }]));
    expect(carpenter).toContain('<div class="jc-ph" aria-hidden="true"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 12l-8.5 8.5');
    const [electrician] = cards(html([{ kind: "market", card: card({ photo: null, trade: { key: "electrician", en: "electrician", no: "elektriker" } }) }]));
    expect(electrician).toContain('<div class="jc-ph" aria-hidden="true">');
    expect(electrician).not.toContain("M15 12l-8.5 8.5");
    expect(electrician).toContain('<span class="eb">Electrical</span>');
  });

  it("a market job never carries one of our own jobs' pictures (the client deck, with our logo)", () => {
    const [, market] = cards(html([{ kind: "own", job: own }, { kind: "market", card: card() }]));
    expect(market).not.toContain(own.image);
    const [deck] = cards(html([{ kind: "market", card: card({ photo: { url: "https://ats.example/brand/client-deck/tomrer.webp", focusX: 50, focusY: 50 } }) }]));
    expect(deck).not.toContain("client-deck");
    expect(deck).toContain('<div class="jc-ph" aria-hidden="true">');
  });
});

describe("ORDER 709: the Norwegian word and the first view", () => {
  it("shows in Cards and in the List row of look B (ORDER 1284), not in Compact", () => {
    const entries: IndexEntry[] = [{ kind: "market", card: card() }];
    expect(html(entries, "cards")).toContain("Tømrer");
    expect(html(entries, "list")).toContain("Norwegian: Tømrer");
    expect(html(entries, "compact").replace(/ href="[^"]*"/g, "")).not.toMatch(/tømrer/i);
  });

  it("ORDER 1284: the first visit opens the List of the approved look B; a stored choice wins", () => {
    expect(DEFAULT_VIEW).toBe("list");
    expect(parseListView(null)).toBe("list");
    expect(parseListView("list")).toBe("list");
    expect(parseListView("compact")).toBe("compact");
  });
});
