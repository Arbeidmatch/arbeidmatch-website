import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { safeNext } from "@/components/candidate-login/candidateLoginRules";
import { fitRequirementLine } from "@/lib/market-jobs/i18n";
import type { FitQuestion, FitVerdict } from "@/lib/market-jobs/types";
import { FitResult, FitRows, marketMarkReturnPath, marketMarkSignInHref, tradeJobsHref } from "./MarketJobClient";

/**
 * ORDER 695 (his words, 2 December 2026, the mockup he approved the same day): Check if I fit asks
 * numbered questions with Yes and No on the right, then decides the next step; Keep and Interested
 * need an account.
 */

const QUESTIONS: FitQuestion[] = [
  { id: "r1", text: "Do you have a trade certificate as a carpenter?", addable: "certificate" },
  { id: "r2", text: "Do you speak Norwegian or another Scandinavian language?", addable: "language" },
];
const CARPENTER = { key: "carpenter", en: "carpenter", no: "tømrer" };
const verdict = (state: FitVerdict["state"], met: number): FitVerdict => ({ state, met, total: 2, toAdd: [] });
const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("ORDER 695: the questions", () => {
  it("lists the questions numbered, one under another, Yes and No on the question's row", () => {
    const html = renderToStaticMarkup(<FitRows questions={QUESTIONS} answers={{ r1: true }} lang="en" />);
    const rows = html.split('<li class="mj-fit-q">').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/^<b class="mj-fit-n" aria-hidden="true">1<\/b><p class="mj-fit-t">Do you have a trade certificate as a carpenter\?<\/p><div class="mj-fit-a"[^>]*><button[^>]*>Yes<\/button><button[^>]*>No<\/button><\/div>/);
    expect(rows[1]).toContain('aria-hidden="true">2</b>');
    // The chosen answer stays filled navy.
    expect(rows[0]).toContain('class="btn navy" aria-pressed="true"');
    expect(rows[1]).not.toContain("navy");
  });
});

describe("ORDER 695: the three results, each with its one button", () => {
  const draw = (v: FitVerdict, answers: Record<string, boolean>) =>
    renderToStaticMarkup(<FitResult id="M-1272" verdict={v} questions={QUESTIONS} answers={answers} lang="en" trade={CARPENTER} />);

  it("every requirement met: Recommend me", () => {
    const html = draw(verdict("fits", 2), { r1: true, r2: true });
    expect(html).toContain("You meet every requirement of this job");
    expect(html).toContain("Your trade certificate as a carpenter");
    expect(html).toContain("Your Norwegian or another Scandinavian language");
    expect(html.match(/class="btn /g)).toHaveLength(1);
    expect(html).toContain(">Recommend me</button>");
  });

  it("most met: Create profile, and Ask about courses beside the missing Norwegian", () => {
    const html = draw(verdict("most", 1), { r1: true, r2: false });
    expect(html).toContain("You meet most requirements of this job");
    expect(html).toContain('data-sheet="message" data-sheet-set="about=Norwegian courses;job=M-1272"');
    expect(html).toContain(">Ask about courses</button>");
    expect(html.match(/class="btn /g)).toHaveLength(1);
    expect(html).toContain(">Create profile</button>");
    expect(html).not.toContain("Recommend me");
    // An ATS that predates the order says "add": read the same way.
    expect(draw(verdict("add", 1), { r1: true, r2: false })).toContain(">Create profile</button>");
  });

  it("fewer than half: the other jobs of the trade, no profile and no recommendation", () => {
    const html = draw(verdict("jobs_that_fit", 0), { r1: false, r2: false });
    expect(html).toContain("Other carpenter jobs fit you better");
    expect(html).toContain('href="/jobs?trade=carpenter"');
    expect(html).toContain(">See carpenter jobs</a>");
    expect(html).not.toContain("Create profile");
    expect(html).not.toContain("Recommend me");
    expect(html).not.toContain("Ask about courses");
  });

  it("speaks the page's language", () => {
    const html = renderToStaticMarkup(<FitResult id="M-1" verdict={verdict("jobs_that_fit", 0)} questions={QUESTIONS} answers={{}} lang="no" trade={CARPENTER} />);
    expect(html).toContain("Andre jobber som tømrer passer deg bedre");
    expect(tradeJobsHref(CARPENTER, "no")).toBe("/jobs?trade=carpenter&lang=no");
    expect(tradeJobsHref(null, "en")).toBe("/jobs");
  });

  it("writes each requirement to the person", () => {
    expect(fitRequirementLine("Do you have a trade certificate as a carpenter?", "en")).toBe("Your trade certificate as a carpenter");
    expect(fitRequirementLine("Do you have a driving licence? Preferably BE.", "en")).toBe("Your driving licence");
    expect(fitRequirementLine("Do you speak fluent English?", "en")).toBe("Your fluent English");
    expect(fitRequirementLine("Are you an experienced welder?", "en")).toBe("You are an experienced welder");
    expect(fitRequirementLine("Har du fagbrev som tømrer? Relevant erfaring kan kompensere.", "no")).toBe("Du har fagbrev som tømrer");
    expect(fitRequirementLine("Snakker du norsk?", "no")).toBe("Du snakker norsk");
    expect(fitRequirementLine("Permis de conducere categoria B", "ro")).toBe("Permis de conducere categoria B");
  });
});

describe("ORDER 695: Recommend me only as the result, Check if I fit at rest", () => {
  it("the market job page has no Recommend me button", () => {
    const page = read("src/app/jobs/m/[id]/page.tsx");
    expect(page).not.toContain("<RecommendButton");
    // ORDER 1285: Check fit is the band's one gold button on every width.
    expect(page.match(/<CheckIfIFitButton /g)).toHaveLength(1);
  });
});

describe("ORDER 695: Keep and Interested need an account", () => {
  const client = read("src/components/jobs/MarketJobClient.tsx");

  it("never counts Keep or Interested as an anonymous event from the job page", () => {
    expect(client).not.toMatch(/postEvent\(id, \{ kind: "(?:keep|interested)" \}\)/);
    expect(client).toContain('onClick={() => void mark("keep")}');
    expect(client).toContain('onClick={() => void mark("interested")}');
  });

  it("opens the account window when signed out, and stores on the profile when signed in", () => {
    expect(client).toMatch(/if \(!\(await candidateSignedIn\(\)\)\) \{\s+setAccount\(kind\);/);
    expect(client).toContain("credentials: \"include\"");
    expect(client).toContain("/api/public/candidate-market-jobs");
  });

  it("comes back to the job after signing in, through a path the sign-in accepts", () => {
    const back = marketMarkReturnPath("M-1272", "keep", "en");
    expect(back).toBe("/candidate/market-job-return?job=M-1272&then=keep");
    expect(safeNext(back)).toBe(back);
    expect(marketMarkReturnPath("M-7", "interested", "no")).toBe("/candidate/market-job-return?job=M-7&then=interested&lang=no");
    expect(new URLSearchParams(marketMarkSignInHref("M-1", "keep", "en").split("?")[1]).get("next")).toBe("/candidate/market-job-return?job=M-1&then=keep");
  });
});
