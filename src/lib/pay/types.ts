/**
 * The pay check's figures as RecOS serves them (ORDER 697): GET
 * /api/public/pay-check, src/lib/pay-check/data.ts in RecOS. Every figure is
 * computed there from the stored rows and recomputed by its audit; this site
 * only shows them. Nothing here is a figure of its own.
 */

export type Cert = "approved" | "own" | "none";
export type Experience = "lt1" | "1to5" | "6plus";
export type Currency = "EUR" | "RON" | "PLN";

export const CERTS: readonly Cert[] = ["approved", "own", "none"];
export const EXPERIENCES: readonly Experience[] = ["lt1", "1to5", "6plus"];
export const CURRENCIES: readonly Currency[] = ["EUR", "RON", "PLN"];

export type PayResult = {
  kind: "legal" | "typical";
  hourly: number;
  tier: { tier: string; labelEn: string; labelNo: string; paragraph: string | null; validFrom: string } | null;
  supplements: { tier: string; rate: number }[];
  month: { low: number; high: number; median: number; year: number } | null;
  typicalHour: number | null;
  net: { amount: number; basis: "legal" | "median" } | { individual: true; basis: "legal" | "median" } | null;
  medianNet: number | null;
  skilledBox: { skilledRate: number; currentRate: number; building: boolean } | null;
  overtime: { at50?: number; at100?: number; least?: number };
};

export type PayLine = { key?: string; en: string; no: string; basis: "LAW" | "AGREEMENT" | null };
export type PaySource = { title: string; url: string; paragraph: string | null; date: string };

export type PayTier = {
  tier: string;
  labelEn: string;
  labelNo: string;
  rate: number;
  isSupplement: boolean;
  needsCert: boolean;
  minExperienceYears: number;
  paragraph: string | null;
};

export type PayTrade = {
  key: string;
  field: string;
  labelEn: string;
  labelNo: string;
  sector: { key: string; nameEn: string; nameNo: string } | null;
  building: boolean;
  jobTradeKey: string | null;
  toolsRate: number | null;
  toolsMonth: number | null;
  tiers?: PayTier[];
  results: Record<string, PayResult>;
  role: { en: string[]; no: string[]; sourceUrl: string } | null;
  sources: PaySource[];
};

export type PayPayload = {
  ok: true;
  privateTest: boolean;
  monthHours: number;
  tax: { rate: number; ceiling: number; year: number };
  fx: Partial<Record<Currency, { nokPerUnit: number; date: string }>>;
  trades: PayTrade[];
  lines: { general: PayLine[]; building: PayLine[]; sector: Record<string, PayLine[]> };
  travel: { zones: { en: string; no: string }[]; own: number[]; employer: number[] } | null;
  sources: { general: PaySource[]; building: PaySource[] };
};

/** A real open job for step 2, from the site's own job list; never an example. */
export type PayJob = { id: string; title: string; place: string; href: string };
