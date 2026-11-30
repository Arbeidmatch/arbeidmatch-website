import { noStoreJson } from "@/lib/apiSecurity";

/**
 * The e-mail code path of the CV builder, retired on 30 November 2026 (the
 * owner's rule: sign in to save and download). A new CV is saved to the
 * candidate's ArbeidMatch profile after sign-in, through RecOS. These routes
 * answer 410 so an old open tab says what to do; my-data, delete and retention
 * keep serving the rows written before, until retention ends them.
 */
export function cvEmailCodePathRetired() {
  return noStoreJson(
    {
      success: false,
      code: "moved_to_profile",
      error: "Your CV is now saved to your ArbeidMatch profile. Reload the page, then press Save and download PDF.",
    },
    { status: 410 },
  );
}
