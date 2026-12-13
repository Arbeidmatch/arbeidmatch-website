import { describe, expect, it } from "vitest";

import { recruiterRequestConfirmLetter } from "./letters";

describe("recruiterRequestConfirmLetter", () => {
  const confirmUrl = "https://www.arbeidmatch.no/recruiter-network/confirm?token=abc_DEF-123";
  const letter = recruiterRequestConfirmLetter({ to: "someone@example.invalid", confirmUrl });

  it("carries the button and the confirm link", () => {
    expect(letter.html).toContain("Confirm my e-mail");
    expect(letter.html).toContain(confirmUrl);
    expect(letter.html).toContain("Someone asked to join the ArbeidMatch recruiter network with this e-mail address.");
    expect(letter.html).toContain("If this was not you, ignore this mail; nothing more will be sent.");
  });

  it("contains neither a name nor a motivation from the form", () => {
    const form = {
      full_name: "Testname Formfield",
      motivation: "A motivation sentence that must never reach the letter.",
    };
    // Extra form fields passed by mistake are not printed either.
    const withExtras = recruiterRequestConfirmLetter({ to: "someone@example.invalid", confirmUrl, ...form } as never);
    for (const html of [letter.html, withExtras.html]) {
      expect(html).not.toContain(form.full_name);
      expect(html).not.toContain(form.motivation);
      expect(html).not.toMatch(/Full name|Motivation/i);
    }
  });
});
