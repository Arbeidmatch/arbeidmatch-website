import { CANDIDATE_FAQ, PAY_CHECK_QUESTION } from "@/lib/candidate-faq";
import type { PremiumArticleSlug } from "@/lib/premium/articleSlugs";
import { PREMIUM_ARTICLES } from "@/lib/premium/articles";

/**
 * ORDER 1287, DO 2: what the Help chat knows, built when the site is built from the pages arbeidmatch.no
 * publishes (no crawling while it runs): the 19 answers of /for-candidates/questions, the five Life in Norway
 * guides, the salary pages and the candidates' pages. Each entry carries the exact page it comes from.
 *
 * His words, 23 December 2026: "iar asistentul nu da alte date decat despre informatiile prezente pe site" and
 * "la intrebari de genul can i bring my family sunt raspunsuri pe faq gen nu? life in norway si ce detalii mai
 * sunt pe site. sa ai harta". The keywords are the words people use for the subject, in the five chat
 * languages, written without accents (fold() takes them off the question too).
 */

export type SiteLink = { label: string; href: string };
export type SiteEntry = {
  id: string;
  source: "faq" | "guide" | "page";
  /** The published English text the answer is. */
  text: string;
  links: SiteLink[];
  keywords: string[];
  /** The answer is about applying: the language rule goes under it (DO 4). */
  applying?: boolean;
};

const FAQ_HREF = "/for-candidates/questions";
const guideHref = (slug: PremiumArticleSlug) => `/for-candidates/life-in-norway/${slug}`;

/** Keywords per FAQ question. A question missing here still enters the index, from its own words. */
const FAQ_KEYWORDS: Record<string, { k: string[]; applying?: boolean; link?: SiteLink }> = {
  "Is the position I saw still open?": { k: ["still open", "still available", "position open", "filled", "inca deschis", "mai este", "fortsatt ledig", "nadal aktualna", "dar laisva", "expired", "closed"] },
  "Which trades do you recruit for?": { k: ["which trades", "what trades", "trades", "fields", "meserii", "domenii", "fag", "bransjer", "zawody", "branze", "profesijos", "sritys", "other jobs", "what jobs"] },
  "Who will employ me?": { k: ["who employs", "who will employ", "employer"] },
  "How much is the pay?": { k: ["pay", "salary"] },
  [PAY_CHECK_QUESTION]: { k: ["earn with my experience", "pay check", "minimum pay", "minimum wage", "typical pay", "salariu minim", "minstelonn", "placa minimalna", "minimalus atlyginimas", "tariff"], link: { label: "Salary pages", href: "/info-salary" } },
  "Is accommodation included?": { k: ["accommodation", "housing"] },
  "Do you pay for the trip to Norway?": { k: ["trip", "travel", "flight"] },
  "Where are the jobs?": { k: ["where are the jobs", "which cities", "locations", "unde sunt joburile", "hvor er jobbene", "gdzie sa oferty", "kur yra darbai"] },
  "Who can apply?": { k: ["who can apply", "citizen", "citizenship", "nationality", "non eu", "outside eu", "eu eea", "passport", "id card", "cetatean", "cetatenie", "pasaport", "statsborger", "pass", "obywatel", "paszport", "pilietis", "pasas", "visa", "work permit", "permis de munca", "arbeidstillatelse", "pozwolenie na prace", "leidimas dirbti", "ukraine", "moldova", "serbia"], applying: true },
  "How much English do I need?": { k: ["english", "language"] , applying: true },
  "I have experience but a diploma is missing. Can I apply?": { k: ["diploma", "certificate", "no certificate", "without certificate", "qualification", "fagbrev", "svennebrev", "diploma lipsa", "fara diploma", "certificat", "atestat", "dyplom", "certyfikat", "bez dyplomu", "diplomas", "sertifikatas", "be diplomo", "experience instead"], applying: true },
  "Where do I send my CV?": { k: ["cv", "resume", "send my cv", "curriculum", "trimit cv", "sende cv", "wyslac cv", "siusti cv", "upload"] , applying: true },
  "I need help writing a CV.": { k: ["write a cv", "writing a cv", "cv help", "help with cv", "cv guide", "cv template", "scriu cv", "ajutor cv", "skrive cv", "napisac cv", "parasyti cv"], link: { label: "CV guide", href: "/cv" } },
  "We are a couple or a team. Can we come together?": { k: ["couple", "together", "team", "partner", "wife", "husband", "friend", "brother", "cuplu", "impreuna", "sotie", "sot", "prieten", "par", "sammen", "kone", "mann", "venn", "para", "razem", "zona", "maz", "kolega", "pora", "kartu", "zmona", "vyras", "draugas"] },
  "When can I start?": { k: ["start", "begin"] },
  "Do I need a D-number?": { k: ["d number", "dnumber", "d nummer", "tax registration", "personal number", "fodselsnummer", "numar d", "numer d", "d numeris"] },
  "I applied earlier. What happens now?": { k: ["applied earlier", "already applied", "my application", "status", "no answer", "no reply", "heard nothing", "am aplicat", "aplicatia mea", "niciun raspuns", "har soekt", "soknaden min", "aplikowalem", "aplikowalam", "moja aplikacja", "brak odpowiedzi", "jau kreipiausi", "mano paraiska", "what happens now"] },
  "How do I talk to a recruiter?": { k: ["recruiter", "talk to", "speak to", "phone", "call", "recrutor", "vorbesc cu", "telefon", "rekrutterer", "ringe", "rekruter", "zadzwonic", "idarbintojas", "skambinti", "contact person", "human"] },
  "Do I pay anything?": { k: ["pay anything", "fee", "cost", "costs", "free", "charge", "money to you", "taxa", "comision", "gratuit", "platesc", "gebyr", "gratis", "betale", "oplata", "prowizja", "darmowe", "place", "mokestis", "nemokamai", "moketi"] },
};

/** Keywords per guide (the five Life in Norway articles). */
const GUIDE_KEYWORDS: Record<PremiumArticleSlug, string[]> = {
  "workers-rights-norway-eu-eea": ["rights", "workers rights", "payslip", "overtime rules", "minimum rate", "drepturi", "fluturas", "rettigheter", "lonnsslipp", "prawa", "pasek", "teises", "algalapelis", "arbeidstilsynet", "labour inspection"],
  "tax-registration-norway-foreign-workers": ["tax", "tax card", "skattekort", "skatt", "skatteetaten", "taxes", "impozit", "card fiscal", "podatek", "karta podatkowa", "mokesciai", "id number", "identification number"],
  "employment-contract-norway-what-to-check": ["contract", "employment contract", "sign", "arbeidskontrakt", "kontrakt", "contract de munca", "semnez", "umowa", "podpisac", "sutartis", "pasirasyti", "agency contract"],
  "nav-benefits-foreign-workers-norway": ["nav", "benefit", "benefits", "unemployment", "sick", "sick leave", "lose my job", "child benefit", "family benefit", "ajutor", "somaj", "boala", "alocatie", "dagpenger", "sykepenger", "barnetrygd", "zasilek", "bezrobocie", "choroba", "pasalpa", "nedarbo", "liga", "vaiko pinigai"],
  "registering-as-worker-norway-eu-eea-checklist": ["register", "registration", "police", "politiet", "bank account", "first weeks", "checklist", "arrive", "arrival", "inregistrare", "politie", "cont bancar", "registrering", "bankkonto", "rejestracja", "policja", "konto bankowe", "registracija", "policija", "banko saskaita", "address"],
};

/** The candidates' pages that are not one answer but a place to read on. */
const PAGE_ENTRIES: SiteEntry[] = [
  {
    id: "page:life-in-norway",
    source: "page",
    text: "Life in Norway has practical guides for your first months, written from official Norwegian sources: registration, tax, contracts, your rights at work and NAV.",
    links: [{ label: "Life in Norway guides", href: "/for-candidates/life-in-norway" }],
    keywords: ["life in norway", "living in norway", "move to norway", "moving", "first months", "viata in norvegia", "mutare", "bo i norge", "flytte", "zycie w norwegii", "przeprowadzka", "gyvenimas norvegijoje", "persikelti"],
  },
  {
    id: "page:info-salary",
    source: "page",
    text: "The salary pages show the minimum and the usual pay for each trade in Norway, so you know what to expect.",
    links: [{ label: "Salary pages", href: "/info-salary" }],
    keywords: ["salary pages", "pay in norway", "wages in norway", "salarii in norvegia", "lonn i norge", "zarobki w norwegii", "atlyginimai norvegijoje", "average salary", "how much do", "earn in norway"],
  },
  {
    id: "page:for-candidates",
    source: "page",
    text: "For candidates explains how we work with you: one profile, the jobs we present you for, and every step until you start.",
    links: [{ label: "For candidates", href: "/for-candidates" }],
    keywords: ["how do you work", "how does it work", "arbeidmatch", "who are you", "about you", "your company", "agency", "cine sunteti", "cum functioneaza", "hvem er dere", "hvordan fungerer", "kim jestescie", "jak to dziala", "kas jus", "kaip tai veikia", "profile", "profil", "create profile", "account"],
  },
];

function faqEntries(): SiteEntry[] {
  return CANDIDATE_FAQ.map((f, i) => {
    const meta = FAQ_KEYWORDS[f.question];
    const own = f.question
      .toLowerCase()
      .replace(/[^a-z ]/g, " ")
      .split(" ")
      .filter((w) => w.length > 4);
    const links: SiteLink[] = [{ label: "Questions and answers", href: FAQ_HREF }];
    if (meta?.link) links.push(meta.link);
    return {
      id: `faq:${i}`,
      source: "faq" as const,
      text: f.answer,
      links,
      keywords: meta ? meta.k : own,
      applying: meta?.applying,
    };
  });
}

function guideEntries(): SiteEntry[] {
  return PREMIUM_ARTICLES.map((a) => ({
    id: `guide:${a.slug}`,
    source: "guide" as const,
    text: `${a.excerpt} Read the guide: ${a.title}.`,
    links: [{ label: `Guide: ${a.title.split(":")[0]}`, href: guideHref(a.slug) }],
    keywords: GUIDE_KEYWORDS[a.slug] ?? [],
  }));
}

/** The whole index, made once per bundle (the sources are modules of this site). */
export const SITE_INDEX: SiteEntry[] = [...faqEntries(), ...guideEntries(), ...PAGE_ENTRIES];

/** The family question, as he asked for it: the couple answer and the NAV guide (DO TESTS). */
export const FAMILY_KEYWORDS = ["family", "families", "children", "child", "kids", "wife and", "familia", "familie", "copii", "copiii", "barn", "rodzina", "rodzine", "dzieci", "seima", "seimos", "seimyna", "vaikai", "vaikus"];
export const FAMILY_LINKS: SiteLink[] = [
  { label: "Questions and answers", href: FAQ_HREF },
  { label: "Guide: NAV for EU/EEA Workers", href: guideHref("nav-benefits-foreign-workers-norway") },
];
