import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

import { JobItems } from "./JobItems";
import { JobsListing } from "./JobsListing";
import { parseListView } from "./ListViewSwitch";
import { parseFilters } from "@/lib/market-jobs/filters";
import type { IndexEntry, OwnRow } from "@/lib/market-jobs/job-index";
import { buildJobList } from "@/lib/market-jobs/job-list";
import { marketItem, ownItem, photoOf, TEST_PHOTO } from "@/lib/market-jobs/list-item";
import type { MarketSiteCard } from "@/lib/market-jobs/types";

/**
 * ORDER 693: the list in its three views, from the mockup he approved on
 * 2 December 2026 (RecOS docs/mockups/job-list-and-page-2026-12-02, tab 2).
 */
const card = (over: Partial<MarketSiteCard> = {}): MarketSiteCard => ({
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
  payAgreed: true,
  perks: ["Varierende arbeidsoppgaver", "Konkurransedyktige betingelser"],
  perksTotal: 5,
  englishWorks: false,
  norwegianRequired: true,
  experienceInsteadOfCertificate: true,
  newToday: true,
  positions: 3,
  applyBy: "As soon as possible, applications are reviewed as they come",
  applyByDate: null,
  postedAt: "2026-12-01T00:00:00Z",
  recruitmentOnly: false,
  housingProvided: true,
  views: 12,
  hearts: 3,
  shares: 1,
  photo: null,
  ...over,
});

const NO_LANGUAGE = card({
  id: "M-1272",
  place: "Oslo",
  zone: null,
  norwegianRequired: false,
  englishWorks: false,
  positions: 2,
  housingProvided: false,
  applyBy: "17 December 2026",
  applyByDate: "2026-12-17",
  views: 0,
  hearts: 0,
  shares: 0,
});

const own: OwnRow = {
  id: "job-1",
  title: "Electrician",
  title_en: null,
  trade_no: "elektriker",
  category: "Electrical",
  location: "Bergen",
  country: "Norway",
  tradeName: "Electrician",
  hourly_rate_offer: 260,
  accommodation_provided: true,
  public_requires_norwegian: false,
  public_requires_dsb: true,
  industry: "electrical",
  engagement: "staffing",
  published_at: null,
  created_at: null,
  public_views: 40,
  public_likes: 2,
  public_shares: 5,
  href: "/stilling/electrician-bergen",
  image: "https://ats.example/api/public/job-card-image/electrician-bergen?v=3",
  rate: "260 NOK/hour",
};

const entries: IndexEntry[] = [
  { kind: "market", card: card() },
  { kind: "market", card: NO_LANGUAGE },
];

const html = (view: "list" | "cards" | "compact", e: IndexEntry[] = entries, extra: Partial<React.ComponentProps<typeof JobItems>> = {}) =>
  renderToStaticMarkup(<JobItems entries={e} view={view} lang="en" {...extra} />);

describe("ORDER 693: the item carries few things", () => {
  it("trade, place with its area, language, positions, housing, apply-by and the three counts", () => {
    const it = marketItem(card(), "en");
    expect(it).toMatchObject({
      trade: "Carpenter",
      ownTitle: null,
      place: "Ringerike, the Oslo area",
      language: "Norwegian required",
      positions: "3 positions",
      housing: "Housing provided",
      pay: null,
      applyBy: "Apply as soon as possible",
      applyShort: "As soon as possible",
      counts: { views: 12, hearts: 3, shares: 1 },
      photo: null,
    });
  });

  it("a dated deadline reads long in List and Cards and short in Compact, in each language", () => {
    expect(marketItem(NO_LANGUAGE, "en")).toMatchObject({ applyBy: "Apply by 17 December 2026", applyShort: "By 17 Dec 2026" });
    expect(marketItem(NO_LANGUAGE, "no")).toMatchObject({ applyBy: "Søk innen 17. desember 2026", applyShort: "Innen 17. des. 2026" });
    expect(marketItem(NO_LANGUAGE, "ro")).toMatchObject({ applyShort: "Până la 17 dec. 2026" });
  });

  it("a deadline RecOS marks as soon as possible reads so, whatever its free text", () => {
    expect(marketItem(card({ applyBy: "Løpende", applyByDate: null, applyAsap: true }), "en")).toMatchObject({ applyBy: "Apply as soon as possible", applyShort: "As soon as possible" });
  });

  it("our own job's English title is marked English on a Norwegian page", () => {
    expect(renderToStaticMarkup(<JobItems entries={[{ kind: "own", job: own }]} view="compact" lang="no" />)).toContain('<b class="jv-t" lang="en">Electrician</b>');
  });

  it("the employer's own title stands beside the trade only when it says something else", () => {
    expect(marketItem(card({ advertTitle: "Industrial mechanic", trade: { key: "mechanic", en: "mechanic", no: "mekaniker" } }), "en").ownTitle).toBe("Industrial mechanic");
    expect(marketItem(card({ advertTitle: "Tømrer" }), "en").ownTitle).toBeNull();
    expect(marketItem(card({ advertTitle: "Bilmekaniker", trade: { key: "mechanic", en: "mechanic", no: "mekaniker" } }), "en").ownTitle).toBeNull();
    expect(marketItem(card({ advertTitle: "Rørleggere", trade: { key: "plumber", en: "plumber", no: "rørlegger" } }), "en").ownTitle).toBeNull();
  });

  it("pay only when the advert states it; never 'Pay agreed with the employer'", () => {
    expect(marketItem(card(), "en").pay).toBeNull();
    expect(marketItem(card({ pay: "260-300 NOK/hour" }), "en").pay).toBe("260-300 NOK/hour");
    for (const view of ["list", "cards", "compact"] as const) expect(html(view)).not.toMatch(/agreed with the employer/i);
  });

  it("an ATS that sends no counts shows none, never a 0 nobody counted; a 0 that was counted is shown", () => {
    expect(marketItem(card({ views: undefined, hearts: undefined, shares: undefined }), "en").counts).toBeNull();
    expect(marketItem(NO_LANGUAGE, "en").counts).toEqual({ views: 0, hearts: 0, shares: 0 });
  });

  it("our own jobs keep their own counts and photo", () => {
    expect(ownItem(own, "en")).toMatchObject({
      trade: "Electrician",
      place: "Bergen",
      language: null,
      housing: "Housing provided",
      pay: "260 NOK/hour",
      counts: { views: 40, hearts: 2, shares: 5 },
      photo: { url: own.image, focusX: 50, focusY: 28 },
    });
  });
});

describe("ORDER 693: out of every item", () => {
  for (const view of ["list", "cards", "compact"] as const) {
    // ORDER 709: Cards draws our own card, which carries the Norwegian word, the badge, the course line, the employer line and the arrow.
    if (view === "compact") it(`${view}: no Job ID, no arrow, no Norwegian trade word, no benefits, no pills, no course line, no "local employer"`, () => {
      // The id is in the advert's address only, never in what the item shows.
      const out = html(view).replace(/ href="[^"]*"/g, "");
      expect(out).not.toContain("M-561");
      expect(out).not.toMatch(/Job ID/);
      expect(out).not.toContain("tømrer");
      expect(out).not.toContain("Varierende");
      expect(out).not.toContain("mj-badge");
      expect(out).not.toMatch(/course/i);
      expect(out).not.toMatch(/local employer/i);
      expect(out).not.toMatch(/New today|Experience/);
    });

    // ORDER 1284: the List row of look B carries the Norwegian word, who employs and "See the job", as Cards does.
    if (view !== "compact") it(`${view}: no Job ID, no benefits, no New today or Experience line`, () => {
      const out = html(view).replace(/ href="[^"]*"/g, "");
      expect(out).not.toContain("M-561");
      expect(out).not.toMatch(/Job ID/);
      expect(out).not.toContain("Varierende");
      expect(out).not.toMatch(/New today|Experience/);
    });

    it(`${view}: each item is one link to the advert, with nothing linked inside it`, () => {
      // ORDER 709: in Cards the Share window beside each card holds its own links (WhatsApp, Facebook); the card is the one link to the advert.
      const out = view === "cards" ? html(view).replace(/<dialog.*?<\/dialog>/gs, "") : html(view);
      const links = out.match(/<a /g) ?? [];
      expect(links).toHaveLength(2);
      expect(out).toContain('href="/jobs/m/M-561"');
      expect(out).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*<(a|button)[ >]/s);
    });

    it(`${view}: the three counts with eye, heart and share`, () => {
      const out = html(view);
      expect(out).toContain('aria-label="12 views, 3 likes, 1 share"');
      expect(out).toContain('aria-label="0 views, 0 likes, 0 shares"');
    });
  }
});

describe("ORDER 693: the three views", () => {
  it("List (ORDER 1284, look B): domain, title, Norwegian word, place, employer, positions, tags, then the deadline and See the job", () => {
    const out = html("list");
    expect(out).toContain('class="jv jv-list"');
    expect(out).toMatch(/class="jb-job jv-a".*jb-trade">Construction<.*jb-title"[^>]*>Carpenter - Ringerike<.*Norwegian: Tømrer.*Ringerike, the Oslo area.*Local employer.*3 positions.*jb-tag">EU\/EEA<.*jb-tag nr">Norwegian required<.*Apply as soon as possible.*See the job/s);
    expect(out).toMatch(/Apply by 17\.12\.2026<small>Deadline<\/small>/);
  });

  it("List: Housing provided only on the job whose advert says so", () => {
    const out = html("list");
    expect(out.match(/class="jb-tag">Housing provided/g)).toHaveLength(1);
  });

  it("Cards (ORDER 709): our own card's frame, the trade's slot, title, place and employer, positions, counts, then the apply-by line under a line", () => {
    const out = html("cards");
    expect(out).toContain('class="jv jv-cards"');
    expect(out).toMatch(/class="jc".*jc-ph.*Construction.*Carpenter - Ringerike.*Ringerike, the Oslo area · Local employer.*EU\/EEA · 3 positions.*12 views.*Norwegian required.*jc-f.*Apply as soon as possible/s);
    expect(out).not.toContain('class="mjc-h"');
  });

  it("Compact: one text row a job, the deadline short", () => {
    const out = html("compact");
    expect(out).toContain('class="jv jv-compact"');
    expect(out).toContain("By 17 Dec 2026");
    expect(out).not.toContain("jv-slot");
  });

  it("the view a device remembers is read safely; anything else is the List of look B (ORDER 1284)", () => {
    expect(parseListView("cards")).toBe("cards");
    expect(parseListView("compact")).toBe("compact");
    expect(parseListView("grid")).toBe("list");
    expect(parseListView(null)).toBe("list");
  });

  it("the page draws the List first (ORDER 1284), with the switch above it", () => {
    const state = parseFilters({});
    const out = renderToStaticMarkup(
      <JobsListing ok heading="Jobs" lede="" list={buildJobList([], [card(), NO_LANGUAGE], state, "en")} state={state} path="/jobs" lang="en" withMarket />,
    );
    expect(out).toContain('class="jv jv-list"');
    expect(out).toMatch(/aria-pressed="true"[^>]*>(?:(?!<\/button>).)*List<\/button>/);
    expect(out).toContain("Cards</button>");
    expect(out).toContain("Compact</button>");
  });

  it("an empty list shows no switch, only the empty note", () => {
    const state = parseFilters({ trade: "welder" });
    const out = renderToStaticMarkup(
      <JobsListing ok heading="Jobs" lede="" list={buildJobList([], [card()], state, "en")} state={state} path="/jobs" lang="en" withMarket />,
    );
    expect(out).not.toContain("jv-vs");
    expect(out).toContain("jf-empty");
  });

  it("the switch's words in Norwegian and Romanian", () => {
    const state = parseFilters({});
    for (const [lang, words] of [["no", ["Liste", "Kort", "Kompakt"]], ["ro", ["Listă", "Carduri", "Compact"]]] as const) {
      const out = renderToStaticMarkup(
        <JobsListing ok heading="Jobs" lede="" list={buildJobList([], [card()], state, lang)} state={state} path="/jobs" lang={lang} withMarket />,
      );
      for (const w of words) expect(out).toContain(w);
    }
  });
});

describe("ORDER 693: photo-ready", () => {
  const photo = { url: "/jobs/test-photo.jpg", focusX: 40, focusY: 30 };
  const withPhoto: IndexEntry[] = [{ kind: "market", card: card({ photo }) }];

  it("List: a small picture in the slot, with no text on it, its crop keeping the focus point", () => {
    const out = html("list", withPhoto);
    expect(out).toMatch(/<span class="jb-ph"><img class="jv-slot jv-ph" src="\/jobs\/test-photo.jpg" alt=""[^>]*object-position:40% 30%/);
  });

  it("Cards (ORDER 709): the photo is the top of our own card's frame, its crop keeping the focus point", () => {
    const out = html("cards", withPhoto);
    expect(out).toMatch(/<img class="jc-ph" src="\/jobs\/test-photo.jpg" alt=""[^>]*object-position:40% 30%/);
    expect(out).not.toContain("jv-pc");
  });

  it("Compact stays text", () => {
    expect(html("compact", withPhoto)).not.toContain("test-photo");
  });

  it("without a photo the trade icon stands in the slot", () => {
    expect(html("list")).toContain('<span class="jv-slot" aria-hidden="true">');
  });

  it("the drawn card, which carries the job's title in its own pixels, is never drawn as the photo under the title", () => {
    expect(ownItem(own, "en").photo).not.toBeNull();
    expect(ownItem({ ...own, image_kind: "card" }, "en").photo).toBeNull();
    const out = renderToStaticMarkup(<JobItems entries={[{ kind: "own", job: { ...own, image_kind: "card" } }]} view="cards" lang="en" />);
    expect(out).not.toContain("<img");
    expect(out).toContain('<div class="jc-ph" aria-hidden="true">');
  });

  it("the test photo appears only on a private test list that asks for it", () => {
    expect(marketItem(card(), "en", { testPhoto: true }).photo).toBeNull();
    expect(marketItem(card(), "en", { testPhoto: true, privateTest: true }).photo).toEqual(TEST_PHOTO);
    expect(marketItem(card({ privateTest: true }), "en").photo).toBeNull();
  });

  it("a photo field that is not a photo is none; the focus point stays inside the picture", () => {
    expect(photoOf(null)).toBeNull();
    expect(photoOf({ url: "javascript:alert(1)", focusX: 1, focusY: 1 })).toBeNull();
    expect(photoOf({ url: "//evil.example/x.jpg", focusX: 1, focusY: 1 })).toBeNull();
    expect(photoOf({ url: "https://x.example/a.jpg", focusX: 140, focusY: -5 })).toEqual({ url: "https://x.example/a.jpg", focusX: 100, focusY: 0 });
  });
});
