import { FAMILY_KEYWORDS, FAMILY_LINKS, SITE_INDEX, type SiteEntry, type SiteLink } from "./knowledge";
import { detectLanguage, fold, type ChatLang, type DetectedLang } from "./language";
import { CHAT_TEXTS, ENGLISH_FALLBACK_NOTE } from "./texts";

/**
 * ORDER 1287, DO 3 to 6: one question in, one answer out, in the visitor's browser.
 *
 * No language model and no outside service sees the question (src/lib/ai/outbound-filter.ts in RecOS keeps
 * candidate text away from outside models). The question is matched against the advert's own facts first, then
 * against the index of the site's pages; a question about our jobs that neither holds gets "Send us a message"
 * with Contact us, and anything else gets the one off-topic line, without Contact.
 */

/** The open job's facts, as the page prints them (DO 2). A missing fact is null, never a guess. */
export type JobFacts = {
  kind: "own" | "market";
  /** Our job: staffing (we employ) or recruitment (the client employs); null when nobody has said. */
  model: "staffing" | "recruitment" | null;
  pay: string | null;
  /** Market: the advert states no pay and says it is agreed with the employer. */
  payAgreed?: boolean;
  housing: string | null;
  travel: string | null;
  hours: string | null;
  start: string | null;
  contract: string | null;
  where: string | null;
  norwegianRequired: boolean;
  englishWorks: boolean;
  /** Market: the employer takes applications directly (Apply at the employer is on the page). */
  applyDirect?: boolean;
};

export type ChatAnswer = {
  outcome: "matched" | "not_matched" | "off_topic";
  lang: ChatLang;
  /** One line above the answer: the English fallback, or "published in English only". */
  note: string | null;
  text: string;
  links: SiteLink[];
  /** The language rule under an answer about applying (DO 4). */
  langRule: string | null;
  contact: boolean;
};

type Intent = "salary" | "housing" | "travel" | "language" | "apply" | "employer" | "start" | "hours" | "where" | "contract";

/** Folded keywords per intent, in the five chat languages. Phrases match as whole words. */
const INTENTS: Array<[Intent, string[]]> = [
  ["employer", ["who employs", "who will employ", "who is the employer", "employer", "employed by", "staffing", "recruitment", "bemanning", "rekruttering", "arbeidsgiver", "hvem ansetter", "angajator", "cine ma angajeaza", "cine angajeaza", "recrutare", "pracodawca", "kto zatrudnia", "kto mnie zatrudni", "rekrutacja", "darbdavys", "kas idarbina", "kas mane idarbins", "market job", "agency or"]],
  ["salary", ["salary", "salaries", "pay", "paid", "wage", "wages", "hourly", "per hour", "earn", "money", "nok", "lonn", "lonnen", "timelonn", "betalt", "salariu", "salariul", "plata", "platit", "castig", "bani", "ora", "wynagrodzenie", "pensja", "stawka", "zarobki", "zarabiac", "atlyginimas", "alga", "uzdarbis", "moka"]],
  ["housing", ["housing", "accommodation", "apartment", "room", "rent", "live", "sleep", "bolig", "bosted", "husvaere", "leilighet", "rom", "cazare", "locuinta", "camera", "chirie", "dormi", "zakwaterowanie", "mieszkanie", "pokoj", "nocleg", "apgyvendinimas", "busta", "butas", "kambarys", "nuoma"]],
  ["travel", ["travel", "trip", "flight", "flights", "ticket", "tickets", "transport", "bus", "reise", "fly", "billett", "drum", "drumul", "zbor", "bilet", "bilete", "transportul", "podroz", "dojazd", "lot", "bilety", "kelione", "skrydis", "bilietas", "transportas"]],
  ["language", ["language", "languages", "english", "norwegian", "danish", "swedish", "speak", "speaking", "sprak", "engelsk", "norsk", "snakke", "limba", "limbi", "engleza", "norvegiana", "vorbesc", "romana", "jezyk", "jezyki", "angielski", "norweski", "mowie", "polski", "kalba", "kalbos", "angliskai", "norvegiskai", "kalbu", "lietuviskai", "only romanian", "only polish"]],
  ["apply", ["apply", "applying", "application", "how do i apply", "soke", "soknad", "aplic", "aplica", "aplicare", "aplicatie", "candidez", "aplikowac", "aplikacja", "zglosic", "kandydowac", "aplikuje", "kreiptis", "paraiska", "pateikti", "kandidatuoti"]],
  ["start", ["start", "starting", "begin", "start date", "oppstart", "begynne", "starte", "incep", "incepe", "inceperea", "data de inceput", "rozpoczac", "zaczac", "poczatek", "pradeti", "pradzia"]],
  ["hours", ["hours", "working hours", "shift", "schedule", "rotation", "timer", "arbeidstid", "turnus", "ore", "program", "tura", "godziny", "zmiana", "grafik", "valandos", "pamaina", "grafikas"]],
  ["where", ["where is the job", "where is it", "location", "which city", "address", "hvor er jobben", "unde este jobul", "unde e jobul", "locatia", "gdzie jest praca", "lokalizacja", "kur yra darbas", "vieta"]],
  ["contract", ["contract type", "permanent", "temporary", "fixed term", "fast stilling", "midlertidig", "contract pe perioada", "nedeterminata", "determinata", "umowa na stale", "umowa czasowa", "neterminuota", "terminuota"]],
];

/** Words that make a question ours: a job, applying, working in Norway, us. */
const DOMAIN = ["job", "jobs", "work", "working", "worker", "position", "vacancy", "employ", "employment", "company", "client", "norway", "norwegian", "arbeidmatch", "interview", "visa", "permit", "trade", "jobb", "jobben", "arbeid", "jobbe", "stilling", "norge", "munca", "lucru", "lucra", "loc de munca", "norvegia", "angajare", "interviu", "praca", "pracy", "pracowac", "norwegia", "rozmowa", "darbas", "darbo", "dirbti", "norvegija", "norvegijoje", "pokalbis", "profile", "profil", "cv", "certificate", "experience", "experienta", "erfaring", "doswiadczenie", "patirtis", "advert", "annonse", "anunt", "ogloszenie", "skelbimas", "deadline", "overtime", "holiday", "vacation", "tools", "safety"];

/** Subjects that are never ours, whatever else is in the sentence (weather in Oslo is not about a job). */
const OFF_TOPIC = ["weather", "temperature", "politics", "election", "president", "football", "soccer", "recipe", "cook", "joke", "movie", "film", "music", "song", "horoscope", "bitcoin", "crypto", "dating", "girlfriend", "boyfriend", "religion", "war", "news", "vaer", "vaeret", "vremea", "vreme", "politica", "alegeri", "fotbal", "reteta", "banc", "pogoda", "polityka", "wybory", "pilka", "przepis", "dowcip", "orai", "politika", "rinkimai", "futbolas", "receptas", "anekdotas", "homework", "math"];

const GREETING = ["hi", "hello", "hey", "hei", "hallo", "salut", "buna", "buna ziua", "czesc", "dzien dobry", "labas", "sveiki", "good morning", "god morgen"];

/** Words that also stand in other questions ("pay for the flight", "live in Norway"): half a point. */
const WEAK = new Set(["pay", "paid", "money", "live", "start", "work", "ora", "program"]);

function has(folded: string, phrases: string[]): number {
  const padded = ` ${folded} `;
  let n = 0;
  for (const p of phrases) {
    // A word of five letters or more also matches its longer forms ("cazare" in "cazarea", "familie" in "familien").
    const hit = padded.includes(` ${p} `) || (!p.includes(" ") && p.length >= 5 && padded.includes(` ${p}`));
    if (hit) n += p.includes(" ") ? 2 : WEAK.has(p) ? 0.5 : 1;
  }
  return n;
}

function intentOf(folded: string): Intent | null {
  let best: Intent | null = null;
  let top = 0;
  for (const [intent, words] of INTENTS) {
    const n = has(folded, words);
    if (n > top) {
      best = intent;
      top = n;
    }
  }
  return best;
}

function siteEntryOf(folded: string): SiteEntry | null {
  let best: SiteEntry | null = null;
  let top = 0;
  for (const e of SITE_INDEX) {
    const n = has(folded, e.keywords);
    if (n > top) {
      best = e;
      top = n;
    }
  }
  return best;
}

const ADVERT_LINK = "#jd-facts";

function languageLines(t: (typeof CHAT_TEXTS)[ChatLang], job: JobFacts): string {
  const own = job.norwegianRequired ? t.advertNorwegian : job.englishWorks ? t.advertEnglishWorks : "";
  return own;
}

/** The answer from the advert's own facts, or null when the advert holds nothing for this intent. */
function jobAnswer(intent: Intent, job: JobFacts, lang: ChatLang): Omit<ChatAnswer, "lang" | "note"> {
  const t = CHAT_TEXTS[lang];
  const see: SiteLink[] = [{ label: t.seeAdvert, href: ADVERT_LINK }];
  const ok = (text: string, links: SiteLink[] = see, extra: Partial<ChatAnswer> = {}) => ({ outcome: "matched" as const, text, links, langRule: null, contact: false, ...extra });
  const contact = (text: string) => ({ outcome: "not_matched" as const, text, links: [], langRule: null, contact: true });
  switch (intent) {
    case "employer":
      if (job.kind === "market") return ok(t.market, [{ label: t.howItWorks, href: "/for-candidates" }]);
      if (job.model === "staffing") return ok(t.staffing, [{ label: t.howItWorks, href: "/for-candidates" }]);
      if (job.model === "recruitment") return ok(t.recruitment, [{ label: t.howItWorks, href: "/for-candidates" }]);
      return contact(t.employerUnknown);
    case "salary":
      if (job.pay) return ok(t.salary(job.pay), [...see, { label: t.salaryPages, href: "/info-salary" }]);
      return ok(job.payAgreed ? t.salaryAgreed : t.salaryNone, [...see, { label: t.salaryPages, href: "/info-salary" }]);
    case "housing":
      return ok(job.housing ? t.housing(job.housing) : t.housingNone);
    case "travel":
      return ok(job.travel ? t.travel(job.travel) : t.travelNone);
    case "language": {
      const line = languageLines(t, job);
      return ok(line || t.langRule, see, { langRule: line ? t.langRule : null });
    }
    case "apply": {
      const text = job.kind === "own" ? t.applyOwn : job.applyDirect === false ? t.applyMarketUsOnly : t.applyMarket;
      const line = languageLines(t, job);
      return ok(line ? `${text} ${line}` : text, [{ label: t.howItWorks, href: "/for-candidates" }], { langRule: t.langRule });
    }
    case "start":
      return { outcome: "not_matched" as const, text: job.start ? `${t.start(job.start)} ${t.agreedPerJob}` : t.agreedPerJob, links: job.start ? see : [], langRule: null, contact: true };
    case "hours":
      return job.hours ? ok(t.hours(job.hours)) : contact(t.notOnSite);
    case "where":
      return job.where ? ok(t.where(job.where)) : contact(t.notOnSite);
    case "contract":
      return job.contract ? ok(t.contract(job.contract), [...see, { label: "Guide: Employment Contracts in Norway", href: "/for-candidates/life-in-norway/employment-contract-norway-what-to-check" }]) : contact(t.notOnSite);
  }
}

/** DO 3 to 6: the answer to one question about the open job. */
export function answerQuestion(question: string, job: JobFacts): ChatAnswer {
  const detected: DetectedLang = detectLanguage(question);
  const lang: ChatLang = detected === "other" ? "en" : detected;
  const t = CHAT_TEXTS[lang];
  const note0 = detected === "other" ? ENGLISH_FALLBACK_NOTE : null;
  const folded = fold(question);
  const done = (a: Omit<ChatAnswer, "lang" | "note">, englishOnly = false): ChatAnswer => ({
    ...a,
    lang,
    note: note0 ?? (englishOnly && lang !== "en" ? t.englishOnly : null),
  });

  if (!folded) return done({ outcome: "off_topic", text: t.offTopic, links: [], langRule: null, contact: false });

  // A subject that is never ours wins over a stray word ("the weather where the job is").
  const offTopic = has(folded, OFF_TOPIC) > 0;
  const intent = intentOf(folded);
  const family = has(folded, FAMILY_KEYWORDS) > 0;

  if (offTopic && !intent && !family) return done({ outcome: "off_topic", text: t.offTopic, links: [], langRule: null, contact: false });

  if (family) {
    return done({ outcome: "matched", text: t.family, links: FAMILY_LINKS.map((l, i) => ({ ...l, label: i === 0 ? t.faqLink : l.label })), langRule: null, contact: false });
  }

  // A site page that names the subject in more words than the intent (a guide about tax, the D-number).
  const entry = siteEntryOf(folded);
  const entryScore = entry ? has(folded, entry.keywords) : 0;
  const intentScore = intent ? has(folded, INTENTS.find(([i]) => i === intent)?.[1] ?? []) : 0;

  // "Can I apply without a diploma?": the answer that names the subject wins over the general one on applying.
  const entryWins = entry !== null && (entryScore > intentScore || (intent === "apply" && entryScore === intentScore));
  if (intent && !entryWins) return done(jobAnswer(intent, job, lang));

  if (entry) {
    return done(
      {
        outcome: "matched",
        text: entry.text,
        links: entry.links,
        langRule: entry.applying ? t.langRule : null,
        contact: false,
      },
      true,
    );
  }

  if (has(folded, GREETING) > 0 && folded.split(" ").length <= 3) {
    return done({ outcome: "matched", text: t.greeting, links: [], langRule: null, contact: false });
  }

  if (has(folded, DOMAIN) > 0) return done({ outcome: "not_matched", text: t.notOnSite, links: [], langRule: null, contact: true });

  return done({ outcome: "off_topic", text: t.offTopic, links: [], langRule: null, contact: false });
}
