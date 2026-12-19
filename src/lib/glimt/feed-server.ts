import "server-only";

/**
 * GLIMT ROWS FROM THE BOARD'S OWN JOBS (ORDER 820), on the server render of
 * /jobs: the same list, pay line and employer line the desktop board uses.
 */

import { atsBaseUrl, jobEmployerLabel, jobFacts, jobReference, jobUrl, rateLine, type PublicJob } from "@/lib/jobs-fetch";
import { applyNextStep, contractLabel, glimtEmployerLine } from "@/lib/job-contract";
import type { PayPayload } from "@/lib/pay/types";
import type { GlimtJobFacts } from "./rules";
import { glimtEngagement, glimtRoleOf, type GlimtJob, type GlimtPayFacts } from "./feed";

const INDUSTRY_WORDS: Record<string, string> = {
  construction: "BUILDING AND CIVIL WORKS",
  automotive: "CAR WORKSHOPS",
  industry: "INDUSTRY",
  electrical: "ELECTRICAL",
};

type JobWithGlimt = PublicJob & {
  glimt?: GlimtJobFacts | null;
  video_url?: string | null;
  video_link?: string | null;
  skills_required?: string[] | null;
};

function absolute(url: string | null | undefined): string {
  const u = String(url ?? "").trim();
  if (!u) return "/logo.png";
  return u.startsWith("http") ? u : `${atsBaseUrl()}${u.startsWith("/") ? "" : "/"}${u}`;
}

export function glimtJobOf(job: PublicJob): GlimtJob {
  const j = job as JobWithGlimt;
  const title = (job.title_en ?? job.title ?? "").trim() || "Job";
  const hourly = typeof job.hourly_rate_offer === "number" && Number.isFinite(job.hourly_rate_offer) ? job.hourly_rate_offer : null;
  const rotation = (job.rotation ?? "").trim();
  const tradeNo = (job.trade_no ?? "").trim();
  return {
    id: job.id,
    slug: String(job.public_slug ?? ""),
    href: jobUrl(job) ?? "/jobs",
    title,
    ...glimtRoleOf({ label: j.glimt?.trade_label, key: j.glimt?.trade_key }, title),
    industry: INDUSTRY_WORDS[String(job.industry ?? "")] ?? String(job.category ?? "").toUpperCase(),
    // ORDER 820, DO h: the job page's wording when the advert states no pay (the list still says "Pay in the advert"; ORDER 819).
    pay: rateLine(job) ?? "Agreed at interview",
    hourly,
    city: (job.location ?? "").trim(),
    country: (job.country ?? "").trim() || "Norway",
    // DEV-2D33R2: who employs, never the ATS's "ArbeidMatch" on a recruitment job (job-contract.ts).
    employer: glimtEmployerLine(job, jobEmployerLabel(job)),
    facts: jobFacts(job),
    photo: absolute(job.image_url),
    views: Number(job.public_views ?? 0) || 0,
    likes: Number(job.public_likes ?? 0) || 0,
    shares: Number(job.public_shares ?? 0) || 0,
    posted: job.published_at ?? job.created_at ?? null,
    reference: jobReference(job),
    housing: job.accommodation?.label?.trim() || null,
    rotation: rotation && !/^(no|none|nei|ingen|-)$/i.test(rotation) ? rotation : null,
    // The contract type, as on the job page; who employs is the Employer row (DEV-2D33R2).
    contract: contractLabel((job as { employment_type?: string | null }).employment_type),
    engagement: glimtEngagement(job.engagement),
    needs: Array.isArray(j.skills_required) ? j.skills_required.map((s) => String(s).trim()).filter(Boolean).slice(0, 8) : [],
    video: j.video_url?.trim() || null,
    videoLink: j.video_link?.trim() || null,
    fit: j.glimt ?? null,
    // The job page's own rows, from the same columns (stilling/[slug]).
    shift: (job.shift_type ?? "").trim() || null,
    hours: job.hours_per_week ? `${job.hours_per_week} per week` : null,
    travel: job.travel?.label?.trim() || null,
    tradeNo: tradeNo && tradeNo !== title ? tradeNo : null,
    norwegianRequired: job.public_requires_norwegian === true,
    certificate: job.public_requires_dsb || job.industry === "electrical" ? "DSB certified" : "Trade certificate",
    nextStep: applyNextStep(job.engagement ?? null),
  };
}

/** The pay check's figures per trade, as the approved pay check shows them; a trade without a figure is left out. */
export function glimtPayFacts(payload: PayPayload | null): GlimtPayFacts {
  if (!payload) return { trades: {}, tax: null, eurNok: null, monthHours: null, live: false };
  const trades: GlimtPayFacts["trades"] = {};
  for (const t of payload.trades) {
    const key = t.jobTradeKey ?? null;
    if (!key) continue;
    const legal = (combo: string) => {
      const r = t.results[combo];
      return r && r.kind === "legal" && Number.isFinite(r.hourly) ? r.hourly : null;
    };
    const month = Object.values(t.results).find((r) => r.month)?.month ?? null;
    trades[key] = {
      label: t.labelEn,
      legalCert: legal("approved|1to5"),
      legalNoneYear: legal("none|1to5"),
      legalNoneNew: legal("none|lt1"),
      building: t.building === true,
      month,
      slug: t.key,
    };
  }
  // ORDER 950: /info-salary answers only with at least one trade (pay-page.tsx); without one Glimt offers no Check my pay.
  return { trades, tax: payload.tax ?? null, eurNok: payload.fx?.EUR?.nokPerUnit ?? null, monthHours: payload.monthHours ?? null, live: payload.trades.length > 0 };
}

