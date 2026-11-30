import { describe, expect, it } from "vitest";

import { safeNext } from "@/components/candidate-login/candidateLoginRules";
import { candidateRegisterUrlWithGate } from "@/lib/candidatePortal";
import { CV_BUILDER_RETURN_PATH, decideSaveGate, isSaveReturn, signInHrefs } from "@/lib/cv/save-gate";

describe("Save and download asks for a signed-in candidate", () => {
  it("saves at once when RecOS says the candidate is signed in", () => {
    expect(decideSaveGate(200)).toBe("save");
  });

  it("opens the sign-in step without a candidate session", () => {
    expect(decideSaveGate(401)).toBe("sign_in");
    expect(decideSaveGate(403)).toBe("sign_in");
  });

  it("treats anything else as a passing fault, never as signed in", () => {
    for (const status of [0, 204, 302, 404, 429, 500, 502, 503]) expect(decideSaveGate(status)).toBe("error");
  });

  it("sends both buttons to the sign-in and the registration, returning through RecOS", () => {
    const hrefs = signInHrefs();
    expect(hrefs.signIn).toBe("/candidate-login?next=%2Fcandidate%2Fcv-builder-return");
    expect(hrefs.register).toBe("/candidate-register?next=%2Fcandidate%2Fcv-builder-return");
  });

  it("knows the return from signing in", () => {
    expect(isSaveReturn("?save=1")).toBe(true);
    expect(isSaveReturn("?step=9&save=1")).toBe(true);
    expect(isSaveReturn("?save=0")).toBe(false);
    expect(isSaveReturn("")).toBe(false);
  });
});

describe("the way back is a safe next path", () => {
  it("is accepted by the sign-in", () => {
    expect(safeNext(CV_BUILDER_RETURN_PATH)).toBe(CV_BUILDER_RETURN_PATH);
  });

  it("refuses anything outside the candidate portal", () => {
    for (const bad of ["https://evil.example/candidate/x", "//evil.example/candidate/", "/dashboard", "/candidate", `/candidate/${"x".repeat(400)}`]) {
      expect(safeNext(bad)).toBe("");
    }
  });

  it("rides the registration letter beside the gate token", () => {
    expect(candidateRegisterUrlWithGate("tok", { next: CV_BUILDER_RETURN_PATH })).toBe(
      "https://www.arbeidmatch.no/candidate-login?gate=tok&next=%2Fcandidate%2Fcv-builder-return",
    );
    expect(candidateRegisterUrlWithGate("tok")).toBe("https://www.arbeidmatch.no/candidate-login?gate=tok");
  });
});
