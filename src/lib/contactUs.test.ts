import { describe, expect, it } from "vitest";

import { CONTACT_SUBJECTS, contactFormProblem, contactUsOn, subjectCarriesJob, subjectForPreset } from "./contactUs";

describe("Contact us on the job pages (ORDER 1286)", () => {
  it("offers exactly the six subjects of the approved popup, in its order", () => {
    expect(CONTACT_SUBJECTS.map((s) => s.label)).toEqual([
      "I applied and have not heard back",
      "A question about this job",
      "Help with my profile or sign-in",
      "Arrival and starting work",
      "A general question",
      "Something on the site is not working",
    ]);
  });

  it("shows About <job> only for the application, the job and arrival", () => {
    expect(CONTACT_SUBJECTS.filter((s) => subjectCarriesJob(s.key)).map((s) => s.key)).toEqual(["application", "job", "travel"]);
  });

  it("opens the note under View more on the application, the strip with no subject", () => {
    expect(subjectForPreset("My application", false)).toBe("application");
    expect(subjectForPreset("A job I saw", false)).toBe("job");
    expect(subjectForPreset("My application", true)).toBe("");
    expect(subjectForPreset("Norwegian courses", false)).toBe("");
  });

  it("stays off until switched on, except for a TEST session's preview", () => {
    expect(contactUsOn(undefined, null)).toBe(false);
    expect(contactUsOn("0", null)).toBe(false);
    expect(contactUsOn(undefined, "1")).toBe(true);
    expect(contactUsOn("1", null)).toBe(true);
  });

  it("asks for a subject, ten characters and an address before anything leaves", () => {
    expect(contactFormProblem("", "a long enough message", "a@b.no")).toBe("Choose a subject.");
    expect(contactFormProblem("job", "short", "a@b.no")).toMatch(/10 characters/);
    expect(contactFormProblem("job", "a long enough message", "nope")).toMatch(/e-mail/);
    expect(contactFormProblem("job", "a long enough message", "a@b.no")).toBeNull();
  });
});
