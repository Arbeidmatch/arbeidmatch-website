import { describe, expect, it } from "vitest";
import { applyNextStep, contractLabel, glimtEmployerLine, hiringModelLabel, hiringModelLabelNo } from "./job-contract";

/**
 * DEV-2D33R2, 15 December 2026: Glimt said Contract "Network partner" and
 * Employer "ArbeidMatch" on a recruitment job. The ATS sends "ArbeidMatch"
 * as the label of every unnamed client, so the label alone must not decide.
 */
describe("Glimt's Employer line", () => {
  it("never names ArbeidMatch as the employer of a recruitment job", () => {
    expect(glimtEmployerLine({ engagement: "recruitment", employer_kind: "client_unnamed", employer_label: "ArbeidMatch" }, "x")).toBe("Employed by our network partner");
  });
  it("names us on staffing, a client only when the client agreed, and the label when nobody said", () => {
    expect(glimtEmployerLine({ engagement: "staffing", employer_kind: "client_unnamed", employer_label: "ArbeidMatch" }, "x")).toBe("ArbeidMatch");
    expect(glimtEmployerLine({ engagement: "recruitment", employer_kind: "client_named", employer_label: "Firm AS" }, "x")).toBe("Firm AS");
    expect(glimtEmployerLine({ engagement: null, employer_kind: "client_unnamed", employer_label: "ArbeidMatch" }, "x")).toBe("ArbeidMatch");
    expect(glimtEmployerLine({ engagement: null, employer_label: "" }, "Client of ArbeidMatch")).toBe("Client of ArbeidMatch");
  });
});

describe("job contract copy", () => {
  it.each([
    // REPAIR R46, 4 October 2026: this answered the Norwegian word "Fast" in
    // the English facts panel. The Norwegian wording belongs in the Norsk block.
    ["permanent", "Permanent"],
    ["permanent · full-time", "Permanent"],
    ["fast", "Permanent"],
    ["temporary", "Temporary"],
    ["contract · full-time", "Temporary"],
    ["substitute", "Vikariat"],
    ["seasonal", "Seasonal"],
  ])("formats %s", (value, expected) => expect(contractLabel(value)).toBe(expected));

  /**
   * HIS WORDS, 4 October 2026: "In loc de employed by the company sa fie
   * Network partner". The page never names the client, so the old wording
   * named a company the reader cannot see.
   */
  it("keeps contract type separate from who employs", () => {
    expect(hiringModelLabel("staffing")).toBe("ArbeidMatch employs you directly (Bemanning)");
    expect(hiringModelLabel("recruitment")).toBe("Employed by our network partner");
    expect(hiringModelLabelNo("staffing")).toBe("Ansatt hos ArbeidMatch (Bemanning)");
    expect(hiringModelLabelNo("recruitment")).toBe("Ansatt hos vår nettverkspartner");
  });

  it("never names the client, in either language", () => {
    for (const label of [hiringModelLabel("recruitment"), hiringModelLabelNo("recruitment")]) {
      expect(label).not.toMatch(/client|bedriften|the company/i);
    }
  });
});

describe("what happens after Apply", () => {
  it("tells a bemanning applicant that ArbeidMatch is the employer", () => {
    const said = applyNextStep("staffing");
    expect(said).toContain("ArbeidMatch is your employer");
    // The recruitment promise must not reach a bemanning advert: no client picks here.
    expect(said).not.toContain("If selected");
  });

  it("keeps the client's decision in the sentence for a recruitment advert", () => {
    expect(applyNextStep("recruitment")).toBe(
      "We review your application with the client. If selected, we contact you to arrange an interview.",
    );
  });

  it("promises neither when the ATS has not said which it is", () => {
    const said = applyNextStep(null);
    expect(said).not.toContain("client");
    expect(said).not.toContain("employer");
    expect(said).toContain("next step");
  });
});
