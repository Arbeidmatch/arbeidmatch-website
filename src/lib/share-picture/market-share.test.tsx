import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MarketSiteDetail } from "@/lib/market-jobs/types";
import { titleSize, wrapLines } from "./glimt-share";
import { MarketShareCard, PlainShareCard, marketShareInputs, marketShareVersion } from "./market-share";

/** ORDER 954: what the share picture and the link card of a market job say. */

const lookup = vi.hoisted(() => ({ job: null as null | { job: MarketSiteDetail; staff: boolean } }));

vi.mock("@/lib/market-jobs/fetch", () => ({
  fetchMarketJob: async () => lookup.job,
  previewTokenFromCookies: async () => null,
}));

function detail(over: Partial<MarketSiteDetail> = {}): MarketSiteDetail {
  return {
    id: "M-4008",
    kind: "market",
    state: "open",
    privateTest: false,
    trade: { key: "warehouse", en: "warehouse worker", no: "lagermedarbeider" },
    title: "Warehouse worker",
    advertTitle: null,
    place: "Tromsø",
    zone: null,
    employer: "local employer",
    pay: "382500-479700 NOK/year",
    perks: [],
    englishWorks: true,
    norwegianRequired: false,
    experienceInsteadOfCertificate: false,
    newToday: false,
    positions: 2,
    applyBy: null,
    applyByDate: null,
    postedAt: null,
    recruitmentOnly: true,
    views: 0,
    hearts: 0,
    shares: 0,
    requirements: [],
    tasks: [],
    gives: [],
    ...over,
  } as MarketSiteDetail;
}

const DASH = String.fromCodePoint(0x2013);

describe("the picture's words", () => {
  it("an open job with pay: Glimt's category, title, pay, place and employer", () => {
    const i = marketShareInputs(detail());
    expect(i).toMatchObject({
      category: "INDUSTRY",
      title: `Warehouse worker ${DASH} Tromsø`,
      place: "Tromsø, Norway",
      employer: "Local employer",
      tileRole: "Warehouse worker",
      tilePlace: "Tromsø",
    });
    expect(i.pay).toMatch(/382/);
  });

  it("a job without pay in the advert draws no pay line, never 'agreed with the employer'", () => {
    const i = marketShareInputs(detail({ pay: null, payAgreed: true }));
    expect(i.pay).toBeNull();
    const html = renderToStaticMarkup(<MarketShareCard inputs={i} />);
    expect(html).not.toMatch(/agreed/i);
    expect(html).not.toMatch(/NOK/);
  });

  it("a job without a place leaves the tile's place out and names only the country", () => {
    const i = marketShareInputs(detail({ place: null }));
    expect(i).toMatchObject({ title: "Warehouse worker", place: "Norway", tilePlace: "" });
  });

  it("a long title shrinks to at most three lines and is never cut", () => {
    const long = "Experienced warehouse workers and forklift drivers for a large logistics centre with night shifts";
    const i = marketShareInputs(detail({ title: long }));
    const size = titleSize(i.title, 54);
    expect(size).toBeLessThan(54);
    expect(wrapLines(i.title, size).length).toBeLessThanOrEqual(3);
    expect(wrapLines(i.title, size).join(" ")).toBe(i.title);
    expect(renderToStaticMarkup(<MarketShareCard inputs={i} />)).not.toMatch(/\.\.\.|&hellip;/);
  });

  it("carries no ArbeidMatch name or mark", () => {
    const html = renderToStaticMarkup(<MarketShareCard inputs={marketShareInputs(detail())} />);
    expect(html).toContain("Public advert");
    expect(html).toContain("Glimt");
    expect(html).not.toMatch(/arbeidmatch/i);
  });

  it("the version changes when anything drawn changes", () => {
    const a = marketShareVersion(marketShareInputs(detail()));
    expect(a).toMatch(/^[0-9a-f]{12}$/);
    expect(marketShareVersion(marketShareInputs(detail()))).toBe(a);
    expect(marketShareVersion(marketShareInputs(detail({ place: "Bodø" })))).not.toBe(a);
  });

  it("the plain tile draws only the words it is given", () => {
    const html = renderToStaticMarkup(<PlainShareCard words="This job is closed" />);
    expect(html).toContain("This job is closed");
    expect(html).not.toContain("Public advert");
    expect(html).not.toMatch(/arbeidmatch/i);
  });
});

describe("the link card of /jobs/m/<id>", () => {
  beforeEach(() => {
    lookup.job = null;
  });

  async function meta(id = "M-4008", lang?: string) {
    const { generateMetadata } = await import("@/app/jobs/m/[id]/page");
    return generateMetadata({ params: Promise.resolve({ id }), searchParams: Promise.resolve(lang ? { lang } : {}) });
  }

  it("an open job shares its own title, description and the 1200 x 630 picture", async () => {
    lookup.job = { job: detail(), staff: false };
    const m = await meta();
    const og = m.openGraph as { title: string; description: string; url: string; images: { url: string; width: number; height: number }[] };
    expect(og.title).toBe(`Warehouse worker, Tromsø | ArbeidMatch`);
    expect(og.description).toBe(m.description);
    expect(og.description).toContain("Tromsø");
    expect(og.url).toBe("https://www.arbeidmatch.no/jobs/m/M-4008");
    expect(og.images).toHaveLength(1);
    expect(og.images[0]).toMatchObject({ width: 1200, height: 630 });
    expect(og.images[0].url).toMatch(/^https:\/\/www\.arbeidmatch\.no\/jobs\/m\/M-4008\/share-image\?v=[0-9a-f]{12}$/);
    const tw = m.twitter as { card: string; title: string; images: { url: string }[] };
    expect(tw).toMatchObject({ card: "summary_large_image", title: og.title });
    expect(tw.images[0].url).toBe(og.images[0].url);
  });

  it("every ?lang shares the same picture", async () => {
    lookup.job = { job: detail(), staff: false };
    const en = (await meta()).openGraph as { images: { url: string }[] };
    const no = (await meta("M-4008", "no")).openGraph as { images: { url: string }[] };
    expect(no.images[0].url).toBe(en.images[0].url);
  });

  it("a job without pay still shares its title and picture", async () => {
    lookup.job = { job: detail({ pay: null, payAgreed: true }), staff: false };
    const og = (await meta()).openGraph as { title: string; images: unknown[] };
    expect(og.title).toContain("Warehouse worker");
    expect(og.images).toHaveLength(1);
  });

  it("a closed job shares nothing of the advert", async () => {
    lookup.job = { job: detail({ state: "closed" }), staff: false };
    const m = await meta();
    const text = JSON.stringify({ og: m.openGraph, tw: m.twitter, title: m.title, description: m.description ?? null });
    expect(text).not.toMatch(/Warehouse|Tromsø|382/);
    expect((m.openGraph as { title: string }).title).toBe("This job is closed");
    expect((m.openGraph as { images: { url: string }[] }).images[0].url).toBe("https://www.arbeidmatch.no/jobs/m/M-4008/share-image?v=closed");
  });

  it("a job not found shares the page's own words and the plain tile", async () => {
    const m = await meta();
    expect((m.openGraph as { title: string }).title).toBe("Job not found");
    expect((m.openGraph as { images: { url: string; width: number }[] }).images[0]).toMatchObject({ width: 1200, url: "https://www.arbeidmatch.no/jobs/m/M-4008/share-image?v=notfound" });
  });
});
