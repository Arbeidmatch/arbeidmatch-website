import { describe, expect, it } from "vitest";

import { HANDOVER_ACTION, REFUSAL_CODES, TEXTS, codeForAnswer, errorText, langFrom, refusalText, safeNext, signInStartHref } from "./candidateLoginRules";

/** ORDER 426: the candidate's sign-in on the site; RecOS opens the session behind it. */

describe("the sign-in's addresses", () => {
  it("posts the handover to RecOS's own door", () => {
    expect(HANDOVER_ACTION).toBe("https://ats.arbeidmatch.no/api/public/candidate-sign-in/handover");
  });

  it("starts Google and the fingerprint on RecOS, carrying the visit's next page and invitation only", () => {
    const href = new URL(signInStartHref("google", new URLSearchParams("next=/candidate/jobs&invite=AbCdEf0123456789xyz&email=x@example.invalid")));
    expect(href.origin + href.pathname).toBe("https://ats.arbeidmatch.no/candidate/sign-in/start");
    expect(href.searchParams.get("with")).toBe("google");
    expect(href.searchParams.get("next")).toBe("/candidate/jobs");
    expect(href.searchParams.get("invite")).toBe("AbCdEf0123456789xyz");
    expect(href.searchParams.has("email")).toBe(false);
    expect(new URL(signInStartHref("passkey", new URLSearchParams("next=https://evil.example"))).searchParams.has("next")).toBe(false);
  });

  it("lands only inside the portal", () => {
    expect(safeNext("/candidate/profile")).toBe("/candidate/profile");
    expect(safeNext("//evil.example")).toBe("");
    expect(safeNext("https://evil.example/candidate/")).toBe("");
    expect(safeNext(null)).toBe("");
  });
});

describe("the sign-in's words", () => {
  it("speaks English and Norwegian only, with every line in both", () => {
    expect(Object.keys(TEXTS).sort()).toEqual(["en", "no"]);
    expect(Object.keys(TEXTS.no).sort()).toEqual(Object.keys(TEXTS.en).sort());
    expect(langFrom("no")).toBe("no");
    expect(langFrom("nb")).toBe("no");
    expect(langFrom("ro")).toBe("en");
  });

  it("asks the citizenship question of his rule B", () => {
    expect(TEXTS.en.citizenshipQ).toMatch(/work permit/);
    expect(TEXTS.no.citizenshipQ).toMatch(/arbeidstillatelse/);
  });

  it("shows one line for each error RecOS sends back, and a plain one for the rest", () => {
    expect(errorText("", "en")).toBeNull();
    expect(errorText("handover_failed", "en")).toMatch(/new code/);
    expect(errorText("link_invalid", "no")).toMatch(/kode/);
    expect(errorText("anything", "en")).toBe("Something went wrong. Please try again.");
  });
});

describe("every refusal has a sentence (ORDER 672, F6)", () => {
  const ROUTE_CODES = [
    // the sign-in, from RecOS and from the site's own route
    "invalid_email", "email_no_mail", "code_too_soon", "code_too_many", "code_send_failed", "code_missing", "code_wrong", "code_spent",
    "ticket_expired", "gate_other_email", "under_age", "recruiter_account", "portal_linked_other", "account_blocked", "invite_invalid",
    "failed", "too_many_attempts", "unavailable", "invalid_request", "gate_needed",
    // the create route
    "invalid_citizenship", "invalid_birth_date", "consent_required", "page_old", "citizenship", "too_soon", "too_many_requests",
    "address_refused", "letter_failed", "mail_unavailable", "gate_unavailable", "gate_not_renewable", "general",
    // why the create form opens after a code, and the handover's redirects
    "gate_missing", "gate_expired", "gate_used", "gate_invalid", "handover_failed",
  ];

  it("has every code the two routes return, in English and in Norwegian, never the code itself", () => {
    for (const code of ROUTE_CODES) {
      expect(REFUSAL_CODES).toContain(code);
      for (const lang of ["en", "no"] as const) {
        const line = refusalText(code, lang, 30);
        expect(line).not.toBe(code);
        expect(line).not.toMatch(/^[a-z_]+$/);
      }
      expect(refusalText(code, "no", 30)).not.toBe(refusalText(code, "en", 30));
    }
  });

  it("counts the waits it is given", () => {
    expect(refusalText("code_too_soon", "en", 45)).toBe("A new code can be sent in 45 seconds.");
    expect(refusalText("code_too_soon", "no", 45)).toBe("En ny kode kan sendes om 45 sekunder.");
    expect(refusalText("too_soon", "en", 12.2)).toMatch(/13 seconds/);
  });

  it("never shows a raw code: RecOS's door refusals become a sentence", () => {
    for (const raw of ["forbidden", "visitor_unknown", "invalid_body", "invalid_action"]) {
      expect(codeForAnswer(400, { error: raw })).toBe("unavailable");
    }
    expect(codeForAnswer(429, { error: "Too many requests" })).toBe("too_many_attempts");
    expect(codeForAnswer(401, { error: "x", code: "code_wrong" })).toBe("code_wrong");
    expect(codeForAnswer(500, { error: "x", code: "made_up" })).toBe("failed");
    expect(codeForAnswer(200, { ok: true })).toBeNull();
    expect(refusalText("visitor_unknown", "no")).toBe("Noe gikk galt. Prøv igjen.");
  });

  it("says the citizenship rule as RecOS holds it", () => {
    expect(refusalText("citizenship", "en")).toMatch(/Norwegian work permit/);
    expect(refusalText("citizenship", "no")).toMatch(/arbeidstillatelse/);
  });
});
