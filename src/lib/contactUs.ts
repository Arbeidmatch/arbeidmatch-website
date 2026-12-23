/**
 * "Contact us" on the job pages (ORDER 1286, the popup in the mockup approved
 * on 23 December 2026: docs/mockups/job-detail-2026-12-23/index.html).
 *
 * His words: "punem un contact pe fiecare page unde ei aleg din tabel ce
 * problema au daca este referitoare la aplicare, intrebari generale etc".
 * The message goes to RecOS (Inbox > Candidates); the answer comes from there.
 *
 * Pure: the six subjects, which preset opens which subject, and the switch.
 */

export const CONTACT_SUBJECTS = [
  { key: "application", label: "I applied and have not heard back" },
  { key: "job", label: "A question about this job" },
  { key: "profile", label: "Help with my profile or sign-in" },
  { key: "travel", label: "Arrival and starting work" },
  { key: "general", label: "A general question" },
  { key: "site", label: "Something on the site is not working" },
] as const;

export type ContactSubjectKey = (typeof CONTACT_SUBJECTS)[number]["key"];

export function isContactSubject(value: unknown): value is ContactSubjectKey {
  return CONTACT_SUBJECTS.some((s) => s.key === value);
}

/** The subjects that show "About <role>, <place>" and carry the job id, as the popup draws them. */
export function subjectCarriesJob(key: string): boolean {
  return key === "application" || key === "job" || key === "travel";
}

/**
 * The subject a button opens the popup on. The "not heard from us" note opens
 * on the application; a job's own questions on this job; the Contact us strip
 * at the foot opens with no subject chosen.
 */
export function subjectForPreset(about: string | null | undefined, fromHelpbar: boolean): ContactSubjectKey | "" {
  if (fromHelpbar) return "";
  if (about === "My application") return "application";
  if (about === "A job I saw") return "job";
  return "";
}

export const CONTACT_PREVIEW_KEY = "am-contact-preview";

/**
 * The switch (DO 9): off in production until the privacy notice v20 paragraph
 * is published. While off, a TEST session turns the popup on for itself with
 * ?contact_preview=1 (RecOS still takes only TEST addresses then).
 */
export function contactUsOn(env: string | undefined, preview: string | null): boolean {
  return String(env ?? "").trim() === "1" || preview === "1";
}

export const CONTACT_MESSAGE_MIN = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** What stops Send before anything leaves the page, or null. */
export function contactFormProblem(subject: string, message: string, email: string): string | null {
  if (!isContactSubject(subject)) return "Choose a subject.";
  if (message.trim().length < CONTACT_MESSAGE_MIN) return `Write at least ${CONTACT_MESSAGE_MIN} characters.`;
  if (!EMAIL.test(email.trim())) return "Write a valid e-mail address.";
  return null;
}
