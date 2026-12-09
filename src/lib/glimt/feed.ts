/**
 * GLIMT: THE SAME JOBS, DRAWN AS A FEED (ORDER 820).
 *
 * His question, 6 December 2026: "verziunea mobila este conectata la cea
 * desktop nu? adica nu incarcam sistemul aiurea?" It is: these rows are made
 * from the very list the desktop board renders (getBoard, fetchPublicJobs from
 * RecOS /api/public/jobs), on the same server render, with the same pay line
 * and the same employer line. Nothing here asks RecOS anything. Pure.
 */

import type { GlimtJobFacts } from "./rules";

/** The sign's own field: only the two answers RecOS gives; anything else is no sign, never a default. */
export function glimtEngagement(value: unknown): GlimtJob["engagement"] {
  return value === "staffing" || value === "recruitment" ? value : null;
}

export type GlimtJob = {
  id: string;
  slug: string;
  href: string;
  title: string;
  industry: string;
  pay: string;
  /** The advert's hourly pay as a number when it states one, for the line in the visitor's money. */
  hourly: number | null;
  city: string;
  country: string;
  employer: string;
  facts: string[];
  photo: string;
  views: number;
  likes: number;
  shares: number;
  posted: string | null;
  reference: string | null;
  housing: string | null;
  rotation: string | null;
  contract: string | null;
  /** Who employs, as RecOS answers it (engagementFor): the sign on the picture. null = not known, no sign (ORDER 852). */
  engagement: "staffing" | "recruitment" | null;
  needs: string[];
  video: string | null;
  videoLink: string | null;
  fit: GlimtJobFacts | null;
  /** What the job page shows and the list already carries (8 December 2026): one screen of details, no second page. */
  shift: string | null;
  hours: string | null;
  travel: string | null;
  /** The Norwegian trade name beside the English title, as on the job page. */
  tradeNo: string | null;
  norwegianRequired: boolean;
  /** "Trade certificate", or "DSB certified" for the trades the law certifies: the job page's own line. */
  certificate: string;
  /** What happens after Apply, which depends on who employs (applyNextStep). */
  nextStep: string;
  /**
   * ORDER 860: set only on a public advert from the market (board PhonePublic), never on our own
   * jobs. Such an item is drawn with the sign "Public advert", a poster made of its own words in
   * place of a photo, and the button Recommend me; its presses go where the market job page sends them.
   */
  advert?: GlimtPublicAdvert;
};

/** The parts of a public advert that only its own card draws (ORDER 860, board PhonePublic). */
export type GlimtPublicAdvert = {
  /** The market job's id (M-...), the one its page and its counters go by. */
  id: string;
  /** The trade in large letters on the poster, in English. */
  trade: string;
  /** The place under it, as the advert names it; empty when it names none. */
  place: string;
  /** The category the poster takes its colour from (POSTER_TONES). */
  tone: GlimtTone;
};

export type GlimtTone = "building" | "electrical" | "industry" | "car" | "transport" | "cleaning";

/** The poster's two colours per category, the glow and the ground (board PhonePublic: gold on dark for building). */
export const POSTER_TONES: Record<GlimtTone, { glow: string; ground: string }> = {
  building: { glow: "#9C8040", ground: "#3A3020" },
  electrical: { glow: "#4C7BB0", ground: "#1C2E44" },
  industry: { glow: "#7C8794", ground: "#262D36" },
  car: { glow: "#A0583E", ground: "#3A2420" },
  transport: { glow: "#4E9474", ground: "#1C3A2E" },
  cleaning: { glow: "#4A9AA0", ground: "#1A3638" },
};

/**
 * The rest of the advert, which only the job's own record holds (the list does
 * not carry it): read once when Details opens, by the job's slug. Every field
 * is the advert's own; an absent one is null or empty and shows nothing.
 */
export type GlimtAdvert = {
  /** The advert's text in English when it carries both languages, else the text as it is. Sanitised in RecOS. */
  html: string | null;
  /** The Norwegian half, when the advert carries both. */
  htmlNo: string | null;
  start: string | null;
  employment: string | null;
  required: string[];
  preferred: string[];
  certificates: string[];
  skills: string[];
};

/** The trade's figures for Good to know, read from the approved pay check (RecOS pay-check data). */
export type GlimtPayFacts = {
  /** Per pay check trade key. Only a trade with a stored figure is here. */
  trades: Record<
    string,
    {
      label: string;
      legalCert: number | null;
      legalNoneYear: number | null;
      legalNoneNew: number | null;
      month: { low: number; median: number; high: number; year: number } | null;
      slug: string;
    }
  >;
  tax: { rate: number; ceiling: number; year: number } | null;
  eurNok: number | null;
  monthHours: number | null;
};

/** "≈ 3 870 EUR/month before tax", or null when the advert or the rate gives no figure. Non-breaking spaces. */
export function payInEuro(hourly: number | null, pay: GlimtPayFacts): string | null {
  if (hourly == null || !pay.eurNok || !pay.monthHours) return null;
  const eur = Math.round((hourly * pay.monthHours) / pay.eurNok / 10) * 10;
  if (!Number.isFinite(eur) || eur <= 0) return null;
  return `≈ ${groupNb(eur)} EUR/month before tax`;
}

/**
 * The country by its name, as the phone boards of 8 December draw it ("Trondheim, Norway"):
 * a two-letter code from the job ("NO") becomes its English name; a name stays as written,
 * and a code nobody knows is shown as it came.
 */
export function countryName(country: string): string {
  const c = country.trim();
  if (!/^[A-Za-z]{2}$/.test(c)) return c;
  try {
    const name = new Intl.DisplayNames(["en"], { type: "region" }).of(c.toUpperCase());
    return name && name.toUpperCase() !== c.toUpperCase() && !/^unknown/i.test(name) ? name : c;
  } catch {
    return c;
  }
}

/** 48 710 with a non-breaking space, so a figure never splits over two lines. */
export function groupNb(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
