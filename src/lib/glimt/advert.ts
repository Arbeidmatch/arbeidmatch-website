/**
 * THE REST OF AN ADVERT FOR GLIMT'S DETAILS SCREEN.
 *
 * HIS REPORT, 8 December 2026: "pe mobil din glimt la details intra pe un vizual
 * care nu are toate detaliile apoi pe alt vizual care are toate detaliile,
 * trebuie optimizat". Details held only what the job list carries, and a link
 * sent the person to the job page for the rest. The list does not carry the
 * advert's text, its start, its contract type, its questions or its
 * certificates; the job's own record does. This turns that record into what
 * Details shows, with the job page's own rules (stilling/[slug]): the same
 * fields, the same split of the two languages, nothing worked out from the text.
 * Pure.
 */

import { splitJobAdvertLanguages } from "@/lib/job-advert-languages";
import { contractLabel } from "@/lib/job-contract";
import type { PublicJobDetail } from "@/lib/jobs-fetch";
import type { GlimtAdvert } from "./feed";

const list = (values: unknown): string[] => (Array.isArray(values) ? values.map((v) => String(v ?? "").trim()).filter(Boolean) : []);

export function glimtAdvertOf(job: PublicJobDetail): GlimtAdvert {
  const whole = (job.description_html ?? "").trim();
  // Norwegian and English when the advert was written with both; Glimt is read in English, so that half comes first.
  const halves = splitJobAdvertLanguages(whole);
  const asked = Array.isArray(job.requirements) ? job.requirements : [];
  const prompts = (required: boolean) => asked.filter((r) => Boolean(r?.required) === required).map((r) => String(r?.prompt ?? "").trim()).filter(Boolean);
  return {
    html: halves ? halves.en : whole || null,
    htmlNo: halves ? halves.no : null,
    start: (job.start_date_text ?? "").trim() || null,
    employment: contractLabel(job.employment_type),
    required: prompts(true),
    preferred: prompts(false),
    certificates: list(job.required_certificates),
    skills: list(job.skills_required),
  };
}
