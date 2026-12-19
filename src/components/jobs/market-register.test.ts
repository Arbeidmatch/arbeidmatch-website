import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { safeNext } from "@/components/candidate-login/candidateLoginRules";
import { gateSourceFrom } from "@/lib/candidateGate";
import { marketSignInPath } from "@/lib/market-jobs/pure";

/**
 * ORDER 514, rule 14b (board 7): a visitor who fits registers in the same
 * window. The window draws the one entry gate with the job as its source, so
 * RecOS saves the request for that job with the profile (rule 20).
 */

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("register in the same window on a market job", () => {
  const client = read("src/components/jobs/MarketJobClient.tsx");

  it("never sends the visitor away to the register page", () => {
    expect(client).not.toContain("/candidate-register");
  });

  it("draws the one entry gate inside the window with the job as the source", () => {
    // Loaded on demand, so its stylesheet does not block the job lists (ORDER 713).
    expect(client).toMatch(/const CreateProfile = dynamic\(\(\) => import\("@\/components\/candidate-login\/CandidateLoginScreen"\)\.then\(\(m\) => m\.CreateProfile\)/);
    expect(client).toMatch(/<CreateProfile lang=\{lang === "no" \? "no" : "en"\} params=\{new URLSearchParams\(\{ job: id, \.\.\.\(check \? \{ check \} : \{\}\) \}\)\}[^\n]*embedded \/>/);
    expect(gateSourceFrom(new URLSearchParams({ job: "M-12" }))).toBe("job:M-12");
    // ORDER 860: from Glimt the five answers of its check ride along; the source stays the job.
    expect(gateSourceFrom(new URLSearchParams({ job: "M-12", check: "Carpenter~gt3~0~0~english" }))).toBe("job:M-12");
  });

  it("opens it from Recommend me and Create profile, never before the check", () => {
    // ORDER 695: Recommend me and Create profile in the result, and Create profile for a job with nothing to check.
    expect(client.match(/setRegistering\(true\)/g)?.length).toBe(3);
    expect(client).toMatch(/state === "fits" \? \([\s\S]*?onRecommend\?\.\(\)[\s\S]*?t\.recommendMe/);
    expect(client).toMatch(/onRecommend=\{\(\) => \{\s+void postEvent\(id, \{ kind: "recommend" \}\);\s+setRegistering\(true\);/);
  });

  it("sends Sign in to RecOS's window for this job, where a signed-in candidate confirms Recommend me", () => {
    const href = marketSignInPath("M-12");
    const next = new URL(href, "https://www.arbeidmatch.no").searchParams.get("next");
    expect(href.startsWith("/candidate-login?")).toBe(true);
    expect(next).toBe("/candidate/jobs?filter=opportunities&job=M-12");
    expect(safeNext(next)).toBe(next);
    expect(client).toContain("window.location.assign(marketSignInPath(id))");
  });

  it("keeps the gate's own page laid out as before", () => {
    const screen = read("src/components/candidate-login/CandidateLoginScreen.tsx");
    expect(screen).toContain("embedded ? styles.embed : styles.contents");
    expect(read("src/components/candidate-login/CandidateLogin.module.css")).toMatch(/\.contents \{\s*display: contents;/);
  });
});
