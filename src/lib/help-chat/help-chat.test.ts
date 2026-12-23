import { describe, expect, it } from "vitest";

import { CANDIDATE_FAQ } from "@/lib/candidate-faq";
import { PREMIUM_ARTICLES } from "@/lib/premium/articles";

import { answerQuestion, type JobFacts } from "./answer";
import { SITE_INDEX } from "./knowledge";
import { answerLabel, rateCheck, RATE_LIMIT, visitorLabel } from "./labels";
import { detectLanguage } from "./language";
import { CHAT_TEXTS } from "./texts";

const OWN: JobFacts = {
  kind: "own",
  model: "staffing",
  pay: "297 NOK/hour",
  housing: "Help with accommodation",
  travel: null,
  hours: "37.5 hours per week",
  start: null,
  contract: "Permanent",
  where: "Trondheim, Norway",
  norwegianRequired: false,
  englishWorks: false,
};
const MARKET: JobFacts = { ...OWN, kind: "market", model: null, pay: null, payAgreed: true, norwegianRequired: true, applyDirect: true };

const OFF = CHAT_TEXTS.en.offTopic;

describe("ORDER 1287: the knowledge index", () => {
  it("holds all 19 answers of Questions and answers, each with its page", () => {
    const faq = SITE_INDEX.filter((e) => e.source === "faq");
    expect(CANDIDATE_FAQ).toHaveLength(19);
    expect(faq).toHaveLength(19);
    for (const f of CANDIDATE_FAQ) {
      const e = faq.find((x) => x.text === f.answer);
      expect(e, f.question).toBeTruthy();
      expect(e!.keywords.length, f.question).toBeGreaterThan(0);
      expect(e!.links[0].href).toBe("/for-candidates/questions");
    }
  });

  it("holds the five Life in Norway guides, each linked to its own page", () => {
    const guides = SITE_INDEX.filter((e) => e.source === "guide");
    expect(guides).toHaveLength(5);
    for (const a of PREMIUM_ARTICLES) {
      const e = guides.find((g) => g.id === `guide:${a.slug}`);
      expect(e, a.slug).toBeTruthy();
      expect(e!.links[0].href).toBe(`/for-candidates/life-in-norway/${a.slug}`);
      expect(e!.keywords.length).toBeGreaterThan(0);
    }
  });

  it("keeps every keyword in the folded form the question is matched in", () => {
    for (const e of SITE_INDEX) for (const k of e.keywords) expect(k, e.id).toMatch(/^[a-z0-9 ]+$/);
  });
});

describe("ORDER 1287: answers", () => {
  it("the family question gets the couple answer and the NAV guide", () => {
    const a = answerQuestion("Can I bring my family?", OWN);
    expect(a.outcome).toBe("matched");
    expect(a.text).toContain("each of you creates a profile");
    expect(a.links.map((l) => l.href)).toEqual(["/for-candidates/questions", "/for-candidates/life-in-norway/nav-benefits-foreign-workers-norway"]);
    expect(a.contact).toBe(false);
  });

  it("the weather gets the one off-topic line without Contact", () => {
    const a = answerQuestion("What is the weather like in Oslo?", OWN);
    expect(a).toMatchObject({ outcome: "off_topic", text: OFF, contact: false, links: [] });
    expect(answerQuestion("Tell me a joke", OWN).outcome).toBe("off_topic");
    expect(answerQuestion("Who will win the election?", OWN).text).toBe(OFF);
  });

  it("a start date question gets the Contact line", () => {
    const a = answerQuestion("Can I start on the 5th instead of the 1st?", OWN);
    expect(a.outcome).toBe("not_matched");
    expect(a.text).toContain("Send us a message.");
    expect(a.contact).toBe(true);
  });

  it("a job question the site does not answer gets Send us a message with Contact, never a person answers", () => {
    const a = answerQuestion("Do I need to bring my own work tools?", OWN);
    expect(a).toMatchObject({ outcome: "not_matched", text: "That is not on the site. Send us a message.", contact: true });
    for (const t of Object.values(CHAT_TEXTS)) expect(JSON.stringify(t)).not.toMatch(/person answers|reply within/i);
  });

  it("an answer about applying carries the language rule", () => {
    const a = answerQuestion("How do I apply?", OWN);
    expect(a.text).toContain("Press Apply");
    expect(a.langRule).toBe(CHAT_TEXTS.en.langRule);
    expect(a.langRule).toMatch(/English, Norwegian, Danish or Swedish/);
    expect(answerQuestion("Which languages do I need?", OWN).text).toMatch(/English, Norwegian, Danish or Swedish/);
    const ro = answerQuestion("Pot aplica dacă vorbesc doar română?", MARKET);
    expect(ro.lang).toBe("ro");
    expect(ro.text).toBe("Acest anunț cere norvegiană.");
    expect(ro.langRule).toBe(CHAT_TEXTS.ro.langRule);
  });

  it("says who employs, by the kind of job", () => {
    expect(answerQuestion("Who employs me?", OWN).text).toBe(CHAT_TEXTS.en.staffing);
    expect(answerQuestion("Who employs me?", { ...OWN, model: "recruitment" }).text).toBe(CHAT_TEXTS.en.recruitment);
    expect(answerQuestion("Who employs me?", MARKET).text).toBe(CHAT_TEXTS.en.market);
    expect(answerQuestion("Who employs me?", { ...OWN, model: null }).contact).toBe(true);
  });

  it("answers from the advert's facts and says when the advert holds none", () => {
    expect(answerQuestion("What is the salary?", OWN).text).toBe("The advert gives 297 NOK/hour.");
    expect(answerQuestion("What is the salary?", MARKET).text).toBe(CHAT_TEXTS.en.salaryAgreed);
    expect(answerQuestion("Is housing included?", OWN).text).toBe("On housing, the advert says: Help with accommodation.");
    expect(answerQuestion("Do you pay for the flight?", OWN).text).toBe(CHAT_TEXTS.en.travelNone);
    expect(answerQuestion("Where is the job?", OWN).text).toBe("The job is in Trondheim, Norway.");
  });

  it("answers from the guides and the other answers", () => {
    expect(answerQuestion("How do I get a tax card?", OWN).links[0].href).toBe("/for-candidates/life-in-norway/tax-registration-norway-foreign-workers");
    expect(answerQuestion("Do I need a D-number?", OWN).text).toContain("D-number");
    expect(answerQuestion("Do I pay anything to you?", OWN).text).toContain("free for candidates");
    expect(answerQuestion("Where do I send my CV?", OWN).text).toContain("cv@arbeidmatch.no");
  });

  it("answers in the visitor's language, and in English with a line saying so otherwise", () => {
    expect(answerQuestion("Hva er lønnen?", OWN)).toMatchObject({ lang: "no", text: "Annonsen oppgir 297 NOK/hour." });
    expect(answerQuestion("Jakie jest wynagrodzenie?", OWN).lang).toBe("pl");
    expect(answerQuestion("Koks atlyginimas?", OWN).lang).toBe("lt");
    const de = answerQuestion("Wie hoch ist das Gehalt für diese Arbeit?", OWN);
    expect(de.lang).toBe("en");
    expect(de.note).toMatch(/answer in English/);
    // A published English-only answer says so in the visitor's language.
    expect(answerQuestion("Am nevoie de numar D?", OWN).note).toBe(CHAT_TEXTS.ro.englishOnly);
  });
});

describe("ORDER 1287: labels and limits", () => {
  const at = new Date(2026, 11, 23, 11, 2);
  it("Client when not signed in, the first name with date and time when signed in", () => {
    expect(visitorLabel({ signedIn: false, firstName: null }, at)).toBe("Client");
    expect(visitorLabel({ signedIn: true, firstName: "Ana" }, at)).toBe("Ana · 23.12.2026 11:02");
    expect(visitorLabel({ signedIn: true, firstName: null }, at)).toBe("You · 23.12.2026 11:02");
  });
  it("Help chat with the time, and the date when signed in", () => {
    expect(answerLabel({ signedIn: false, firstName: null }, at)).toBe("Help chat · 11:02");
    expect(answerLabel({ signedIn: true, firstName: "Ana" }, at)).toBe("Help chat · 23.12.2026 11:02");
  });
  it("refuses more than the limit inside the window", () => {
    const now = 1_000_000;
    const full = Array.from({ length: RATE_LIMIT.max }, (_, i) => now - i * 1000);
    expect(rateCheck(full, now).allowed).toBe(false);
    expect(rateCheck(full, now + RATE_LIMIT.windowMs + RATE_LIMIT.max * 1000).allowed).toBe(true);
  });
  it("detects the five languages", () => {
    expect(detectLanguage("What is the salary?")).toBe("en");
    expect(detectLanguage("Pot aplica daca vorbesc doar romana?")).toBe("ro");
    expect(detectLanguage("Czy mogę aplikować?")).toBe("pl");
    expect(detectLanguage("Ar galiu kreiptis?")).toBe("lt");
    expect(detectLanguage("Kan jeg søke på jobben?")).toBe("no");
  });
});
