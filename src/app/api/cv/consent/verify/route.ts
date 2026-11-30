import { cvEmailCodePathRetired } from "@/lib/cv/retired";

export const dynamic = "force-dynamic";

/** Retired on 30 November 2026: a new CV is saved to the candidate's profile after sign-in (see lib/cv/retired.ts). */
export function POST() {
  return cvEmailCodePathRetired();
}
