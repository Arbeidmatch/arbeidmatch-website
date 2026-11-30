/**
 * SAVE AND DOWNLOAD ASK THE CANDIDATE TO SIGN IN (the owner's rule, 30 November
 * 2026: "il lasam sa si-l faca, apoi daca vrea sa-l salveze si sa-l descarce,
 * trebuie sa se logeze"). The builder works without an account and keeps the
 * draft in this browser. Pressing Save asks RecOS whether this browser is signed
 * in as a candidate; if not, the candidate signs in or creates a profile on this
 * site and comes back through RecOS's /candidate/cv-builder-return to
 * /cv-gen?save=1, where the draft is saved to the profile and downloaded.
 *
 * Pure, so the tests read it.
 */

import { safeNext } from "@/components/candidate-login/candidateLoginRules";

/** RecOS's route for the builder: GET answers whether a candidate is signed in, POST saves. */
export const RECOS_CV_BUILDER_ENDPOINT = "https://ats.arbeidmatch.no/api/public/candidate-cv-builder";

/** The candidate-portal path every way of signing in returns to; RecOS sends the person on to the builder. */
export const CV_BUILDER_RETURN_PATH = "/candidate/cv-builder-return";

/** The flag the return carries, so the builder saves at once. */
export const SAVE_PARAM = "save";

export type SaveGateDecision = "save" | "sign_in" | "error";

/**
 * What the builder does with RecOS's answer: 200 save now; 401 or 403 (no
 * candidate session, or a team account in this browser) show the sign-in step;
 * anything else is a passing fault, said as one.
 */
export function decideSaveGate(status: number): SaveGateDecision {
  if (status === 200) return "save";
  if (status === 401 || status === 403) return "sign_in";
  return "error";
}

/** The two buttons of the sign-in step, both returning to the builder. */
export function signInHrefs(): { signIn: string; register: string } {
  const next = encodeURIComponent(safeNext(CV_BUILDER_RETURN_PATH));
  return {
    signIn: `/candidate-login?next=${next}`,
    register: `/candidate-register?next=${next}`,
  };
}

/** Whether this visit is the return from signing in, asking the builder to save. */
export function isSaveReturn(search: string): boolean {
  return new URLSearchParams(search).get(SAVE_PARAM) === "1";
}
