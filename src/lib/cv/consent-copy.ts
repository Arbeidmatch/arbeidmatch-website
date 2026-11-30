/**
 * WHAT THE CV BUILDER PROMISES ABOUT A CANDIDATE'S CV.
 *
 * Since 30 November 2026 (the owner's rule: "trebuie sa fie logat ca sa-si poata
 * descarca cv-ul"), the builder works without an account and keeps the draft in
 * the candidate's own browser. Save and Download ask the candidate to sign in or
 * create a profile; the CV is then saved to their ArbeidMatch profile in RecOS
 * and downloaded. The consent is the one given when the profile was created, in
 * RecOS's own registration. The builder asks no second consent and no job alerts
 * box of its own.
 *
 * The two statements below are the wording the retired e-mail code path showed
 * from 25 September 2026 (legal review: the first box an acknowledgement that
 * the privacy notice was read, the consent the second box on its own). They are
 * kept unchanged because every consent record written by that path stores their
 * hash, and my-data and erasure still serve those rows until retention ends them.
 * Changing a character of them changes CONSENT_TEXT_SHA256.
 */

export const PRIVACY_CONSENT_TEXT = "I have read the privacy notice.";

export const WORK_PROFILE_CONSENT_TEXT =
  "I agree that ArbeidMatch Norge AS creates a work profile for me so that I can be matched with jobs. My CV and the details in it are shared with our own recruitment systems and with the processors we use to run them. I can access, correct or delete my data at any time.";

/** The two statements of the retired path, in the order they were rendered. */
export const REQUIRED_CONSENT_TEXTS = [PRIVACY_CONSENT_TEXT, WORK_PROFILE_CONSENT_TEXT] as const;

/** The promise the builder makes today, beside the Save and download button. */
export const CV_SAVE_PROMISE =
  "Your CV is saved to your ArbeidMatch profile when you sign in, and you can see, change or delete it there at any time.";
