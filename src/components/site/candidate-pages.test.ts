import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { CANDIDATE_FAQ, faqFor, PAY_CHECK_QUESTION } from "@/lib/candidate-faq";

import { FAQ_GROUPS, FAQ_LINKS } from "./candidates/CandidateFaq";
import { SITE_PATHS, activeCandidateTab, hidesFooter, isCandidatePath, pageAction, siteLang } from "./siteNav";

/**
 * ORDER 295, stage 3: the candidate pages and sheets of the approved mockup.
 * The look was checked in the browser at 1440 and 390; what is checked here
 * is that nothing a live form had was lost on the way into a sheet.
 */

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("the candidate pages", () => {
  it("have their own addresses, in English, with the tab row and the footer", () => {
    for (const p of ["/for-candidates", "/for-candidates/questions", "/for-candidates/support", "/jobs", "/stilling/murer-oslo"]) {
      expect(siteLang(p), p).toBe("en");
      expect(isCandidatePath(p), p).toBe(true);
      expect(hidesFooter(p), p).toBe(false);
    }
    expect(SITE_PATHS.questions).toBe("/for-candidates/questions");
    expect(SITE_PATHS.support).toBe("/for-candidates/support");
    expect(activeCandidateTab("/for-candidates/questions")).toBe(SITE_PATHS.questions);
    expect(activeCandidateTab("/for-candidates/support")).toBe(SITE_PATHS.support);
    expect(activeCandidateTab("/stilling/x")).toBe(SITE_PATHS.jobs);
    expect(pageAction("/for-candidates/questions")).toMatchObject({ href: "/jobs?view=glimt" });
  });

  it("keep the general support door where the platform terms and the letters point", () => {
    expect(SITE_PATHS.supportAll).toBe("/contact?support=1");
  });

  it("show all eighteen questions, each once, each with its link", () => {
    const grouped = FAQ_GROUPS.flatMap((g) => g.questions);
    expect(grouped).toHaveLength(19);
    expect(new Set(grouped).size).toBe(19);
    for (const item of CANDIDATE_FAQ) {
      expect(grouped, item.question).toContain(item.question);
      expect(FAQ_LINKS[item.question], item.question).toBeTruthy();
    }
    expect(faqFor(false)).toHaveLength(18);
  });

  it("show the pay check question only while the pay check is public, after the pay question, with its link", () => {
    const pay = FAQ_GROUPS.find((g) => g.title === "Pay and contract")?.questions ?? [];
    expect(pay.indexOf(PAY_CHECK_QUESTION)).toBe(pay.indexOf("How much is the pay?") + 1);
    expect(FAQ_LINKS[PAY_CHECK_QUESTION]).toMatchObject({ label: "Check your pay", href: "/info-salary" });
    expect(faqFor(false).map((f) => f.question)).not.toContain(PAY_CHECK_QUESTION);
    expect(faqFor(true).map((f) => f.question)).toContain(PAY_CHECK_QUESTION);
    const page = read("src/app/for-candidates/questions/page.tsx");
    expect(page).toContain("faqFor(payCheckPublic).map(");
    expect(page).toContain("<CandidateFaq payCheckPublic={payCheckPublic} />");
    const comp = read("src/components/site/candidates/CandidateFaq.tsx");
    expect(comp).toContain("payCheckPublic || q !== PAY_CHECK_QUESTION");
  });

  it("send a candidate with a question to the support page, never to Facebook", () => {
    const answer = CANDIDATE_FAQ.find((f) => f.question === "How do I talk to a recruiter?")?.answer ?? "";
    expect(answer).toContain("candidate support page");
    expect(JSON.stringify(CANDIDATE_FAQ)).not.toMatch(/facebook/i);
  });
});

describe("the candidate sheets keep every field, consent and check of the live forms", () => {
  const sheets = read("src/components/site/sheet/CandidateSheets.tsx");

  it("job alerts: e-mail, trade, both consents, the honeypot, the same route", () => {
    const block = sheets.slice(sheets.indexOf("export function AlertsSheet"), sheets.indexOf("export function RegisterSheet"));
    expect(block).toContain('fetch("/api/newsletter"');
    expect(block).toContain("JSON.stringify({ email: email.trim(), trade, notifyConsent, dataConsent, website })");
    expect(block).toContain('href={SITE_PATHS.privacy} target="_blank"');
  });

  // ORDER 396: the one entry gate. Citizenship, date of birth, e-mail and one consent, in that order, on the sheet the page opens.
  it("create profile: citizenship, date of birth, e-mail and one consent, the pause, the same route", () => {
    const block = sheets.slice(sheets.indexOf("export function RegisterSheet"), sheets.indexOf("export function MessageSheet"));
    const page = read("src/app/candidate-register/page.tsx");
    expect(block).toContain('fetch("/api/candidate-join-network"');
    const order = ['label="Citizenship"', 'id="am-register-birth"', 'id="am-register-email"', "GATE_CONSENT_TEXT_LEAD"].map((m) => block.indexOf(m));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(block).toContain("consent_text_version: GATE_CONSENT_TEXT_VERSION");
    expect(block).toContain("source,");
    // The one-minute pause between requests stays, under the same key.
    expect(sheets).toContain('const COOLDOWN_KEY = "arbeidmatch-candidate-request-cooldown"');
    expect(block).toContain('href={SITE_PATHS.privacy} target="_blank"');
    // ORDER 426: the page is the create face of the candidate sign-in screen, with the same fields and route.
    expect(page).toContain('<CandidateLoginScreen initialView="create" />');
  });

  // ORDER 426: the sign-in screen's create face asks the gate's questions in the same order, to the same route.
  it("the sign-in screen's create face keeps the gate's fields, order, consent version and pause", () => {
    const screen = read("src/components/candidate-login/CandidateLoginScreen.tsx");
    const block = screen.slice(screen.indexOf("function CreateProfile"));
    expect(block).toContain('fetch("/api/candidate-join-network"');
    const order = ['name="cl-citizenship"', 'id="cl-gate-birth"', 'id="cl-gate-email"', "GATE_CONSENT_TEXT_LEAD"].map((m) => block.indexOf(m));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(block).toContain("consent_text_version: GATE_CONSENT_TEXT_VERSION");
    expect(screen).toContain('const GATE_COOLDOWN_KEY = "arbeidmatch-candidate-request-cooldown"');
  });

  it("candidate message: the support route with its minimums, honeypot and human check, and the privacy notice linked", () => {
    const block = sheets.slice(sheets.indexOf("export function MessageSheet"));
    expect(block).toContain('fetch("/api/support-report"');
    expect(block).toContain("detail.trim().length < 10");
    expect(block).toContain("company_website: trap");
    expect(block).toContain("form_rendered_at: renderedAt.current");
    expect(block).toContain('<PrivacySwitch lang="en"');
  });
});

describe("the job page", () => {
  const page = read("src/app/stilling/[slug]/page.tsx");

  it("applies only with a profile, through the same two doors and query", () => {
    expect(page).toContain("next: `/candidate/apply/${slug}`");
    expect(page).toContain('consent: "1"');
    expect(page).toContain("`${CANDIDATE_PORTAL_LOGIN_ABSOLUTE_URL}?${portalQuery}`");
    // A new profile only through the one entry gate (ORDER 396), carrying the advert.
    expect(page).toContain("candidateRegisterHref(`job:${slug}`, { next: `/candidate/apply/${slug}` })");
    expect(page).not.toMatch(/<form/);
  });

  // ORDER 602 (30 November 2026) brought the views, likes and shares back; since 17 December 2026
  // (his words) Like, Share and Save stand beside the advert's details, never on the photo.
  it("shows the advert's photo, with its views, Like, Share and Save beside the details", () => {
    expect(page).toContain("job.image_kind === \"card\" ? null");
    expect(page).toContain("<JobPageEngagement");
    expect(page).toMatch(/photo=\{null\}\s+apart/);
    const rail = read("src/components/jobs/JobEngagement.tsx");
    for (const label of ['aria-label="Like"', 'aria-label="Save"', 'className="jp-round"', 'action: next ? "like" : "unlike"']) expect(rail).toContain(label);
  });
});

// ORDER 395: consent is never taken from the address bar; consent=1 records nothing without the person's own tick.
describe("the sign-in screen sends a consent only from the tick", () => {
  it("does not turn consent=1 into a consent", () => {
    const screen = read("src/components/candidate-login/CandidateLoginScreen.tsx");
    expect(screen).not.toMatch(/get\("consent"\)/);
    expect(screen).toContain("const consentNow = onProfile && needs.consent && accepted;");
  });
});
