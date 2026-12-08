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
  needs: string[];
  video: string | null;
  videoLink: string | null;
  fit: GlimtJobFacts | null;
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

/** 48 710 with a non-breaking space, so a figure never splits over two lines. */
export function groupNb(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
