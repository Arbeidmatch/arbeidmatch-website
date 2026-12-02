/**
 * The pure parts of /api/candidate-join-network (ORDER 672), apart so the
 * route file exports only what Next.js allows and the tests read them alone.
 */

/** The field a refused body names, from the schema's first complaint. */
export function fieldCode(issues: readonly { path: readonly PropertyKey[] }[]): string {
  const field = String(issues[0]?.path?.[0] ?? "");
  if (field === "email") return "invalid_email";
  if (field === "citizenship") return "invalid_citizenship";
  if (field === "date_of_birth") return "invalid_birth_date";
  if (field === "consent") return "consent_required";
  return "page_old";
}

/** RecOS's gate refusals that are the visitor's input, said as such and never as an outage. */
export const INPUT_REFUSALS: Record<string, string> = {
  invalid_email: "Enter a valid e-mail address.",
  invalid_birth_date: "Check your date of birth.",
  invalid_citizenship: "Choose your answer about citizenship.",
  consent_required: "Tick the consent to continue.",
};

export const CITIZENSHIP_REFUSED = "At this time, ArbeidMatch accepts candidate profiles only from EU/EEA citizens and holders of a Norwegian work permit.";

/**
 * One request a minute per address, per instance: set only once a letter went
 * out (or a proven token went back), so a retry after a refusal or a failed
 * letter is never made to wait.
 */
const lastSentAt = new Map<string, number>();
const MINUTE = 60_000;

export function waitSeconds(email: string, now = Date.now()): number {
  const at = lastSentAt.get(email);
  return at && now - at < MINUTE ? Math.ceil((MINUTE - (now - at)) / 1000) : 0;
}

export function markSent(email: string, now = Date.now()) {
  lastSentAt.set(email, now);
  if (lastSentAt.size > 5000) for (const [k, at] of lastSentAt) if (now - at >= MINUTE) lastSentAt.delete(k);
}

/** For the tests only: forget every pause. */
export function forgetPauses() {
  lastSentAt.clear();
}

/**
 * A reserved test domain (RFC 2606: .invalid, .test, .example, .localhost):
 * a live check's TEST address. Nothing is mailed about it, our own notice to
 * cv@ included (his rule of 1 December 2026: a test sends nothing outward).
 */
export function isReservedTestAddress(email: string): boolean {
  return /\.(invalid|test|example|localhost)$/i.test(email.trim());
}
