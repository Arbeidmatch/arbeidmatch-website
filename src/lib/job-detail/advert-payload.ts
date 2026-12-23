import { LANGUAGE_LABELS, splitJobAdvertLanguages } from "@/lib/job-advert-languages";
import { MARKET_LANG_TAG, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { advertFor, isEmptyAdvert, openMapUrl } from "@/lib/market-jobs/pure";
import type { MarketSiteDetail } from "@/lib/market-jobs/types";
import { advertOpening, advertRest, type AdvertOpening } from "./advert-split";
import { ownMapSrc, placePoint, type MapPoint } from "./places";

/**
 * ORDER 1285, DO 4: what View more loads. The page's first HTML holds the opening only (advertOpening); the
 * whole advert in each of its languages, the map and the translation note come from /api/job-advert on the
 * first press. The same builders decide the opening the page prints, so the two can never disagree.
 */

/** Per address on /api/job-advert: a person opens a few adverts a minute; a scraper walking the board is stopped. */
export const ADVERT_RATE = { max: 20, windowMs: 10 * 60 * 1000 } as const;

export type JdMap = { src: string; open: string; place: string };
export type OwnAdvertLanguage = { code: "en" | "no"; label: string; html: string };
export type OwnAdvertPayload = { kind: "own"; languages: OwnAdvertLanguage[]; map: JdMap | null };
export type MarketSection = { key: string; title: string; paragraphs: string[]; items: string[] };
export type MarketAdvertPayload = {
  kind: "market";
  textLang: string;
  sections: MarketSection[];
  note: string | null;
  checkSourceUrl: string | null;
  checkSource: string;
  map: JdMap | null;
};

type OwnSource = { description_html?: string | null; location?: string | null; country?: string | null };

function esc(s: string): string {
  return s.replace(/&(?!(#\d+|#x[0-9a-f]+|[a-z]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function openingHtml(o: AdvertOpening | null): string {
  if (!o) return "";
  return `${o.heading ? `<h2>${esc(o.heading)}</h2>` : ""}<p>${esc(o.paragraph)}</p>`;
}

/** The opening our job page prints: the English half when the advert has two, else the advert itself. */
export function ownOpening(job: OwnSource): AdvertOpening | null {
  const halves = splitJobAdvertLanguages(job.description_html);
  return advertOpening(halves ? halves.en : job.description_html);
}

function mapOf(point: MapPoint | null, place: string, open?: string): JdMap | null {
  if (!point) return null;
  return { src: ownMapSrc(point), open: open ?? openMapUrl(point), place };
}

export function ownAdvertPayload(job: OwnSource): OwnAdvertPayload {
  const halves = splitJobAdvertLanguages(job.description_html);
  const whole = (html: string) => `${openingHtml(advertOpening(html))}${advertRest(html)}`;
  const languages: OwnAdvertLanguage[] = halves
    ? [
        { code: "en", label: "English", html: whole(halves.en) },
        { code: "no", label: "Norsk", html: whole(halves.no) },
      ]
    : job.description_html?.trim()
      ? [{ code: "en", label: LANGUAGE_LABELS.en, html: whole(job.description_html) }]
      : [];
  const location = (job.location ?? "").trim();
  const point = placePoint(location);
  const place = [location, (job.country ?? "").trim() || "Norway"].filter(Boolean).join(", ");
  return { kind: "own", languages, map: mapOf(point, place) };
}

type MarketSource = Pick<MarketSiteDetail, "id" | "requirements" | "tasks" | "gives" | "prose" | "english" | "romanian" | "checkSourceUrl" | "advertLanguage" | "map" | "place">;

/** The opening a market page prints: the first paragraph of About the position, else of The work. */
export function marketOpening(job: MarketSource, lang: MarketLang): string | null {
  const { words } = advertFor(job, lang);
  if (isEmptyAdvert(words)) return null;
  const prose = words.prose;
  return prose?.about?.[0]?.trim() || prose?.tasks?.[0]?.trim() || null;
}

export function marketAdvertPayload(job: MarketSource, lang: MarketLang, placeLine: string): MarketAdvertPayload {
  const t = MARKET_TEXTS[lang];
  const { words, wordsLang, note } = advertFor(job, lang);
  const prose = words.prose ?? { about: [], tasks: [], requirements: [], gives: [] };
  const sections: MarketSection[] = isEmptyAdvert(words)
    ? []
    : [
        { key: "about", title: t.aboutPosition, paragraphs: prose.about, items: [] },
        { key: "work", title: t.theWork, paragraphs: prose.tasks, items: words.tasks },
        { key: "asks", title: t.employerAsks, paragraphs: prose.requirements, items: words.requirements },
        { key: "offers", title: t.employerOffers, paragraphs: prose.gives, items: words.gives },
      ].filter((s) => s.paragraphs.length > 0 || s.items.length > 0);
  const noteText = note === "translation" ? t.translationNote : note === "translationOther" ? t.translationNoteOther : null;
  return {
    kind: "market",
    textLang: MARKET_LANG_TAG[wordsLang],
    sections,
    note: noteText,
    checkSourceUrl: job.checkSourceUrl ?? null,
    checkSource: t.checkSource,
    map: mapOf(job.map ?? null, placeLine),
  };
}
