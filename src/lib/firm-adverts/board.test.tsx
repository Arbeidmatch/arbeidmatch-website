import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); }, usePathname: () => "/jobb/x", useRouter: () => ({ back: () => {}, push: () => {} }) }));

const ADVERT = {
  id: "11111111-1111-1111-1111-111111111111",
  slug: "tomrer-abc12345",
  package: "synlig",
  publishedAt: "2026-12-19T10:00:00Z",
  liveUntil: "2027-01-18T10:00:00Z",
  firm: "Eksempel Bygg AS",
  homepage: null,
  content: {
    format: "firm-advert-v2",
    number: "AM-100001",
    title: "Tømrer",
    headline: "Bli med og bygg",
    tasks: "Forskaling og reisverk.",
    places: ["Trondheim"],
    type: "Fast stilling",
    extent: "Heltid",
    payKind: "Fast lønn",
    pay0: "285",
    per: "time",
    ben: ["Bolig", "Annet"],
    req: ["Fagbrev"],
    wlang: ["Norsk"],
    lic: ["B"],
    pre: "Ja",
    qs: [{ k: "req:Fagbrev", must: true }],
    apply: ["Ekstern lenke", "Telefon"],
    applyLink: "https://eksempel.invalid/jobb",
    applyTel: "+47 400 00 000",
    photoPath: "AM-100001/photo.png",
  },
};

vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdminClient: () => null }));

describe("firm adverts on the board", async () => {
  const board = await import("./board");

  it("writes the facts as the approved preview does", () => {
    const c = ADVERT.content;
    expect(board.payText(c)).toBe("285 kr/time");
    expect(board.payText({ payKind: "Lønnsspenn", pay1: "40000", pay2: "48000", per: "måned" })).toBe("40000-48000 kr/måned");
    expect(board.placeText(c)).toBe("Trondheim");
    expect(board.extentText({ extent: "Deltid", pct: "60" })).toBe("Deltid 60 %");
    expect(board.startText({ start: "Dato", startDate: "2027-02-01" })).toBe("01.02.2027");
    expect(board.requirementPills(c)).toEqual(["Fagbrev", "Norsk", "Førerkort B"]);
    expect(board.questionText("req:Fagbrev")).toBe("Har du fagbrev?");
    expect(board.questionText("lang:Norsk")).toBe("Snakker du norsk?");
  });

  it("offers only real ways to apply", () => {
    const ways = board.applyWays(ADVERT.content);
    expect(ways.map((w) => w.kind)).toEqual(["link", "tel"]);
    expect(ways[1].href).toBe("tel:+4740000000");
    expect(board.applyWays({ apply: ["Ekstern lenke", "E-post"], applyLink: "javascript:alert(1)", applyMail: "not a mail" })).toEqual([]);
  });

  it("stands on the board as a row that opens its own page", async () => {
    const { jobUrl, jobCardImage } = await import("@/lib/jobs-fetch");
    const job = board.firmAdvertJob(ADVERT);
    expect(job.id).toBe(`firm-${ADVERT.id}`);
    expect(jobUrl(job)).toBe("/jobb/tomrer-abc12345");
    expect(job.hourly_rate_offer).toBe(285);
    expect(job.employer_label).toBe("Eksempel Bygg AS");
    expect(jobCardImage(job)).toBe("https://www.arbeidmatch.no/jobb/tomrer-abc12345/bilde/photo");
    expect(job.public_requires_norwegian).toBe(true);
  });

  it("draws the advert page, and the questions before the ways to apply", async () => {
    vi.spyOn(board, "fetchFirmAdvert");
    vi.doMock("@/lib/firm-adverts/board", () => ({ ...board, fetchFirmAdvert: async (s: string) => (s === ADVERT.slug ? ADVERT : null) }));
    const { default: Page } = await import("@/app/jobb/[slug]/page");
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: ADVERT.slug }) }));
    for (const text of ["Bli med og bygg", "Eksempel Bygg AS", "285 kr/time", "Trondheim", "Arbeidsoppgaver", "Bolig", "Førerkort B", "Har du fagbrev?", "AM-100001"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain(">Annet<");
    expect(html).not.toContain("https://eksempel.invalid/jobb");
    await expect(Page({ params: Promise.resolve({ slug: "nope" }) })).rejects.toThrow("NOT_FOUND");
  });
});
