import type { PassReason, ReportReason } from "./types";

/**
 * The language a market job page is read in (ORDER 514, rule 7): EN, NO or RO
 * from the switch at the top, and only the chosen one is shown.
 *
 * ?lang=no or ?lang=ro, a plain link and no script, so the page renders in the
 * chosen language on the server and opens at the top like any other page (rule
 * 12). No query means English, the language the approved boards are drawn in.
 *
 * What the page says itself is written here in all three. What the advert says
 * (its tasks, requirements, what the job gives) stays in the advert's own words;
 * the few fixed phrases RecOS adds for a missing fact are translated by
 * `fixedPhrase`. Rule 17: "trade certificate" in English, "certificat de
 * calificare" in Romanian, "fagbrev" only in Norwegian.
 */

export type MarketLang = "en" | "no" | "ro";

/**
 * The languages a visitor can choose. His words, 14 December 2026: "vreau sa mi scoti
 * traducerea din romana de pe site". Romanian is no longer offered and an old
 * address with lang=ro opens the English page; the Romanian texts below are no
 * longer reached.
 */
export const MARKET_LANGS: readonly MarketLang[] = ["en", "no"];

/** The switch shows the codes, as drawn on the boards; the full name is the accessible label. */
export const MARKET_LANG_CODE: Record<MarketLang, string> = { en: "EN", no: "NO", ro: "RO" };
export const MARKET_LANG_NAME: Record<MarketLang, string> = { en: "English", no: "Norsk", ro: "Română" };

/** The value of the page's lang attribute. */
export const MARKET_LANG_TAG: Record<MarketLang, string> = { en: "en", no: "nb", ro: "ro" };

export function parseMarketLang(raw: string | string[] | null | undefined): MarketLang {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "no" || value === "nb" || value === "nn") return "no";
  return "en";
}

/** The same path in another language; English is the bare path. A path may already carry a query (a search on /jobs). */
export function marketLangHref(path: string, lang: MarketLang): string {
  return lang === "en" ? path : `${path}${path.includes("?") ? "&" : "?"}lang=${lang}`;
}

const MONTHS: Record<MarketLang, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  no: ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"],
  ro: ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"],
};

/** The pay floor's trade group as RecOS names it in English ("construction"), in the page's language. */
const FLOOR_TRADE: Record<string, { no: string; ro: string }> = {
  construction: { no: "bygg", ro: "construcții" },
  "electrical work": { no: "elektrofag", ro: "lucrări electrice" },
  electrical: { no: "elektrofag", ro: "lucrări electrice" },
  industry: { no: "industri", ro: "industrie" },
  cleaning: { no: "renhold", ro: "curățenie" },
};

export function floorTrade(en: string, lang: MarketLang): string {
  if (lang === "en") return en;
  return FLOOR_TRADE[en.trim().toLowerCase()]?.[lang] ?? en;
}

function decimal(rate: string, lang: MarketLang): string {
  return lang === "en" ? rate : rate.replace(".", ",");
}

const UNIT: Record<MarketLang, Record<string, string>> = {
  en: { hour: "hour", month: "month", year: "year" },
  no: { hour: "time", month: "måned", year: "år" },
  ro: { hour: "oră", month: "lună", year: "an" },
};

/**
 * A pay line as RecOS writes it ("Starting 276.48 NOK/hour", "300 NOK/hour",
 * "45 000-50 000 NOK/month"), in the page's language. A line in another shape
 * is left as it came.
 */
export function payText(text: string, lang: MarketLang): string {
  if (lang === "en") return text;
  const starting = /^Starting ([\d.]+) NOK\/hour$/.exec(text);
  if (starting) return lang === "no" ? `Fra ${decimal(starting[1], lang)} NOK/time` : `De la ${decimal(starting[1], lang)} NOK/oră`;
  const amount = /^([\d\s.-]+) NOK\/(hour|month|year)$/.exec(text);
  if (amount) return `${amount[1]} NOK/${UNIT[lang][amount[2]]}`;
  return text;
}

/**
 * ORDER 660: the legal minimum as the small sentence under "Agreed with the
 * employer". Only from an ATS that sends the sector (one that confirmed the
 * trade from the advert's own words); otherwise null and no figure is shown.
 */
export function floorLawText(floor: { sector?: string; rate?: number } | null | undefined, lang: MarketLang): string | null {
  const sector = floor?.sector?.trim();
  const rate = floor?.rate;
  if (!sector || typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) return null;
  const figure = Number.isInteger(rate) ? String(rate) : rate.toFixed(2);
  const trade = floorTrade(sector, lang);
  if (lang === "no") return `Etter loven er lønnen i ${trade} minst ${decimal(figure, lang)} kr/time.`;
  if (lang === "ro") return `Prin lege, salariul în ${trade} este de cel puțin ${decimal(figure, lang)} NOK/oră.`;
  return `By law, pay in ${trade} is at least ${figure} NOK/hour.`;
}

/** "Legal minimum pay in construction." */
export function floorLevelText(text: string, lang: MarketLang): string {
  if (lang === "en") return text;
  const m = /^Legal minimum pay in (.+)\.$/.exec(text);
  if (!m) return text;
  const trade = floorTrade(m[1], lang);
  return lang === "no" ? `Allmenngjort minstelønn i ${trade}.` : `Salariul minim legal în ${trade}.`;
}

/** "Arbeidstilsynet, minimum pay in construction, valid from 1 July 2026" */
export function floorSourceText(text: string, lang: MarketLang): string {
  if (lang === "en") return text;
  const m = /^Arbeidstilsynet, minimum pay in (.+), valid from (\d{1,2}) (\w+) (\d{4})$/.exec(text);
  if (!m) return text;
  const month = MONTHS.en.indexOf(m[3]);
  if (month < 0) return text;
  const trade = floorTrade(m[1], lang);
  const day = `${m[2]}. ${MONTHS.no[month]} ${m[4]}`;
  return lang === "no"
    ? `Arbeidstilsynet, minstelønn i ${trade}, gjelder fra ${day}`
    : `Arbeidstilsynet, salariul minim în ${trade}, valabil din ${m[2]} ${MONTHS.ro[month]} ${m[4]}`;
}

/** The fixed phrases RecOS writes for a fact (rule 3 and the advert facts reader's labels). */
const FIXED: Record<string, { no: string; ro: string }> = {
  "Discussed at the interview": { no: "Avtales på intervjuet", ro: "Se discută la interviu" },
  "Usually you arrange your own housing.": { no: "Vanligvis ordner du bolig selv.", ro: "De obicei îți găsești singur locuința." },
  "Usually at your own cost.": { no: "Vanligvis for egen regning.", ro: "De obicei pe cheltuiala ta." },
  Provided: { no: "Ordnes av arbeidsgiver", ro: "Asigurată de angajator" },
  "Provided, deducted from pay": { no: "Ordnes av arbeidsgiver, trekkes fra lønnen", ro: "Asigurată, cu reținere din salariu" },
  "Not provided": { no: "Ordnes ikke", ro: "Nu este asigurată" },
  "Paid to the site": { no: "Betalt til arbeidsstedet", ro: "Plătit până la locul de muncă" },
  "The employer pays your daily trip to the work site": { no: "Arbeidsgiveren betaler den daglige reisen til arbeidsstedet", ro: "Angajatorul plătește drumul zilnic până la locul de muncă" },
  "Travel home paid": { no: "Reise hjem betalt", ro: "Drumul acasă plătit" },
  "Not paid": { no: "Ikke betalt", ro: "Nu se plătește" },
};

/** One part of a start, hours or zone line as the facts reader writes it ("Full time", "6 months", "the Oslo area"). */
const PART: Record<string, { no: string; ro: string }> = {
  "As soon as possible": { no: "Snarest mulig", ro: "Cât mai curând" },
  "By agreement": { no: "Etter avtale", ro: "Prin înțelegere" },
  "can be extended": { no: "kan forlenges", ro: "se poate prelungi" },
  // ORDER 688: the zone as an older ATS wrote it, without "the".
  "Oslo area": { no: "Oslo-området", ro: "zona Oslo" },
  "Full time": { no: "Heltid", ro: "Normă întreagă" },
  "Part time": { no: "Deltid", ro: "Normă parțială" },
  // ORDER 660: the advert's own kind of employment and extent ("Permanent, full time").
  "full time": { no: "heltid", ro: "normă întreagă" },
  "part time": { no: "deltid", ro: "normă parțială" },
  Permanent: { no: "Fast", ro: "Permanent" },
  "Fixed-term": { no: "Engasjement", ro: "Pe durată determinată" },
  Temporary: { no: "Vikariat", ro: "Temporar" },
  Seasonal: { no: "Sesong", ro: "Sezonier" },
  Project: { no: "Prosjekt", ro: "Proiect" },
  Apprenticeship: { no: "Lærling", ro: "Ucenicie" },
  Trainee: { no: "Trainee", ro: "Stagiu" },
  "Summer job": { no: "Sommerjobb", ro: "Job de vară" },
  "Self-employed": { no: "Selvstendig næringsdrivende", ro: "Activitate independentă" },
  rotation: { no: "rotasjon", ro: "rotație" },
  shifts: { no: "skift", ro: "în ture" },
  daytime: { no: "dagtid", ro: "ziua" },
  weekdays: { no: "ukedager", ro: "în zilele lucrătoare" },
  "the Oslo area": { no: "Oslo-området", ro: "zona Oslo" },
  "Vestfold and Telemark": { no: "Vestfold og Telemark", ro: "Vestfold și Telemark" },
};

function part(p: string, lang: "no" | "ro"): string | null {
  const known = PART[p]?.[lang];
  if (known) return known;
  const month = MONTHS.en.indexOf(p);
  if (month >= 0) return MONTHS[lang][month];
  const rotation = /^rotation (\d{1,2}-\d{1,2})$/.exec(p);
  if (rotation) return `${PART.rotation[lang]} ${rotation[1]}`;
  const months = /^(\d{1,2}) months$/.exec(p);
  if (months) return lang === "no" ? `${months[1]} måneder` : `${months[1]} luni`;
  const week = /^([\d.]+) hours a week$/.exec(p);
  if (week) return lang === "no" ? `${decimal(week[1], lang)} timer i uken` : `${decimal(week[1], lang)} ore pe săptămână`;
  return null;
}

export const ROLLING_APPLY = "As soon as possible, applications are reviewed as they come";

/** ORDER 688: a yyyy-mm-dd date written the way the language writes it ("5 January 2027", "5. januar 2027", "5 ianuarie 2027"). */
export function dateText(iso: string | null | undefined, lang: MarketLang): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso ?? "").trim());
  if (!m) return null;
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return lang === "no" ? `${day}. ${MONTHS.no[month]} ${m[1]}` : `${day} ${MONTHS[lang][month]} ${m[1]}`;
}

/**
 * ORDER 688: the deadline in the page's language, as the value of the Apply by
 * row: the date from applyByDate when RecOS sends it, else the English text
 * translated. Rolling reads as its own sentence.
 */
export function applyByValue(card: { applyBy: string | null; applyByDate?: string | null }, lang: MarketLang): { text: string; rolling: boolean } | null {
  const raw = card.applyBy?.trim() || "";
  if (raw === ROLLING_APPLY) return { text: fixedPhrase(raw, lang), rolling: true };
  const fromDate = dateText(card.applyByDate, lang);
  if (fromDate) return { text: fromDate, rolling: false };
  return raw ? { text: fixedPhrase(raw, lang), rolling: false } : null;
}

/**
 * A fact line RecOS writes in English (rule 3's "Discussed at the interview",
 * the facts reader's start, hours and apply-by lines, a zone name), in the
 * page's language. A line with any part the page does not know is left whole,
 * as it came: never half translated.
 */
export function fixedPhrase(text: string, lang: MarketLang): string {
  if (lang === "en") return text;
  const fixed = FIXED[text]?.[lang];
  if (fixed) return fixed;
  if (text === ROLLING_APPLY) return lang === "no" ? "Snarest, søknader behandles fortløpende" : "Cât mai curând, candidaturile se analizează pe măsură ce vin";
  const date = /^(\d{1,2}) (\w+) (\d{4})$/.exec(text);
  if (date && MONTHS.en.includes(date[2])) {
    const month = MONTHS[lang][MONTHS.en.indexOf(date[2])];
    return lang === "no" ? `${date[1]}. ${month} ${date[3]}` : `${date[1]} ${month} ${date[3]}`;
  }
  // The reader capitalises the first part ("Daytime, weekdays"): look it up as written, then in lower case.
  const parts = text.split(", ").map((p, i) => part(p, lang) ?? (i === 0 ? part(p.charAt(0).toLowerCase() + p.slice(1), lang) : null));
  if (parts.some((p) => p === null)) return text;
  const joined = (parts as string[]).join(", ");
  return /^[A-Z]/.test(text) ? capitalised(joined) : joined;
}

/** The question RecOS adds when the job needs Norwegian and the advert's requirements do not ask it. */
const NORWEGIAN_QUESTION = "Do you speak Norwegian or another Scandinavian language?";

/**
 * ORDER 695: a question as the requirement written to the person, for the result list
 * ("Do you have a trade certificate as a carpenter?" -> "Your trade certificate as a carpenter").
 * The note after the question mark is left out. A question of another shape is shown as it is.
 */
export function fitRequirementLine(text: string, lang: MarketLang): string {
  if (text === NORWEGIAN_QUESTION) {
    return lang === "no" ? "Du snakker norsk eller et annet skandinavisk språk" : lang === "ro" ? "Vorbești norvegiana sau altă limbă scandinavă" : "Your Norwegian or another Scandinavian language";
  }
  const mark = text.indexOf("?");
  if (mark < 0) return text;
  const q = text.slice(0, mark).trim();
  let m: RegExpExecArray | null;
  if ((m = /^Do you (?:have|speak) (?:a |an |the |your )?(.+)$/.exec(q))) return `Your ${m[1]}`;
  if ((m = /^Are you (.+)$/.exec(q))) return `You are ${m[1]}`;
  if ((m = /^Can you (.+)$/.exec(q))) return `You can ${m[1]}`;
  if ((m = /^Have you (.+)$/.exec(q))) return `You have ${m[1]}`;
  if ((m = /^Do you (.+)$/.exec(q))) return `You ${m[1]}`;
  if ((m = /^(\p{Lu}\p{Ll}+) du (.+)$/u.exec(q))) return `Du ${m[1]!.toLowerCase()} ${m[2]}`;
  return text;
}

export function fitQuestionText(text: string, lang: MarketLang): string {
  if (lang === "en" || text !== NORWEGIAN_QUESTION) return text;
  return lang === "no" ? "Snakker du norsk eller et annet skandinavisk språk?" : "Vorbești norvegiana sau altă limbă scandinavă?";
}

/**
 * ORDER 688: a Check if I fit question in the page's language. RecOS asks in the
 * advert's own words; when it also sends the English and Romanian question,
 * those are shown on an English or Romanian page. ORDER 696: a job that asks
 * for Norwegian too, as its advert does.
 */
export function fitQuestionShown(q: { text: string; textEn?: string | null; textRo?: string | null }, lang: MarketLang): string {
  if (q.text === NORWEGIAN_QUESTION || lang === "no") return fitQuestionText(q.text, lang);
  const en = q.textEn?.trim() || null;
  const ro = q.textRo?.trim() || null;
  return (lang === "ro" ? (ro ?? en) : en) ?? q.text;
}

/**
 * His words, 8 December 2026: Check if I fit asks in the language the advert is
 * shown in, and never in two languages at once. An English page takes the
 * English set RecOS sends (fitEn) or the English of every question; when one
 * question has no English, all of them read as the advert wrote them.
 */
export function fitQuestionsShown<Q extends { id: string; text: string; textEn?: string | null; textRo?: string | null }>(
  job: { fit?: Q[]; fitEn?: Q[] | null },
  lang: MarketLang,
): (Q & { lang: MarketLang })[] | undefined {
  // His rule, 11 December 2026: every question carries the language it is shown in, so the window around it
  // (title, Yes, No, the result) is never in another one.
  const norwegian = () => job.fit?.map((q) => ({ ...q, text: fitQuestionText(q.text, "no"), lang: "no" as MarketLang }));
  if (lang === "no" || !job.fit) return norwegian();
  const has = (q: Q, key: "textEn" | "textRo") => q.text === NORWEGIAN_QUESTION || Boolean(q[key]?.trim());
  if (lang === "ro" && job.fit.every((q) => has(q, "textRo"))) return job.fit.map((q) => ({ ...q, text: fitQuestionShown(q, "ro"), lang: "ro" as MarketLang }));
  if (job.fit.every((q) => has(q, "textEn"))) return job.fit.map((q) => ({ ...q, text: fitQuestionShown(q, "en"), lang: "en" as MarketLang }));
  if (job.fitEn?.length) return job.fitEn.map((q) => ({ ...q, lang: "en" as MarketLang }));
  return norwegian();
}

/** The language a Check if I fit window speaks: the one its questions are shown in, else the page's. */
export function fitWindowLang(questions: readonly { lang?: MarketLang }[], pageLang: MarketLang): MarketLang {
  return questions.find((q) => q.lang)?.lang ?? pageLang;
}

type Texts = {
  langSwitch: string;
  notFound: string;
  openJobs: string;
  privateTest: string;
  changePicture: string;
  staffOnly: string;
  closed: string;
  seeEveryJob: string;
  employerOffers: string;
  pay: string;
  payAtInterview: string;
  /** ORDER 660: the pay headline when the advert states none, in words. */
  payAgreed: string;
  payAgreedCard: string;
  paySetter: string;
  employment: string;
  source: string;
  employerAsks: string;
  goldTitle: string;
  bigAdvantageLabel: string;
  bigAdvantage: string;
  step1: string;
  step2: string;
  step3: string;
  checkIfIFit: string;
  recommendMe: string;
  whereTitle: string;
  openMap: string;
  mapOf: (place: string) => string;
  /** ORDER 688: the place itself stands in the page header; this line only says what the map can and cannot show. */
  whereText: string;
  /** ORDER 694: the first card under the band, and the rows it adds. */
  keyFacts: string;
  language: string;
  positionsLabel: string;
  travel: string;
  /** ORDER 694: the Travel row when both travel facts say the same. */
  travelBoth: (value: string) => string;
  /** ORDER 694: a rolling deadline as the Apply by row and its small note. */
  asap: string;
  reviewedAsTheyCome: string;
  /** ORDER 694: the two questions under the pay, and their answers. */
  askMinimum: string;
  askTypical: string;
  minimumSentence: (sector: string) => string;
  typicalSentence: (plural: string, lower: string, upper: string) => string;
  typicalSource: (year: number) => string;
  perMonthNok: (n: string) => string;
  /** ORDER 694: the advert's first section. */
  aboutPosition: string;
  /** ORDER 694: views beside the title, and the counts on the reactions. */
  viewsLabel: (n: number) => string;
  heartsLabel: (n: number) => string;
  sharesLabel: (n: number) => string;
  theWork: string;
  housing: string;
  travelToWork: string;
  travelToNorway: string;
  start: string;
  hours: string;
  applyBy: string;
  jobIdFrom: (id: string) => string;
  moreJobs: (trade: string) => string;
  actions: string;
  // Card
  localEmployer: string;
  jobId: (id: string) => string;
  /** ORDER 688: the card's apply-by line as a sentence. */
  applyByLine: (date: string) => string;
  applyRollingLine: string;
  /** ORDER 688: under the first two benefits on a card, how many more the advert names. */
  morePerks: (n: number) => string;
  englishWorks: string;
  /** ORDER 617: the advert says Norwegian is required; shown where "English works" is. */
  norwegianRequired: string;
  /** ORDER 688: the one line under "Norwegian required" on a card. */
  courseHint: string;
  /** ORDER 688: the box on a job that asks for Norwegian, and its button. ORDER 694: one line, online courses. */
  courseText: string;
  courseButton: string;
  experienceVsCertificate: string;
  newToday: string;
  positions: (n: number) => string;
  recruitment: string;
  norwegianLabel: string;
  euEea: string;
  // Check my pay
  checkMyPay: string;
  payTitle: string;
  chooseHours: string;
  hoursAWeek: string;
  weekLabel: (key: 37.5 | 40 | 45 | "rotation") => string;
  legalMinimumForYou: string;
  perMonth: string;
  perHour: (rate: string) => string;
  aboutNok: (n: string) => string;
  workingTimeLabel: string;
  workingTime: string;
  workingTimeLink: string;
  rotationNote: string;
  overtimeNote: (h: number) => string;
  hoursNote: (h: number) => string;
  holidayPay: string;
  employerAgrees: string;
  seeRates: string;
  close: string;
  /**
   * ORDER 619: the apply button opens the employer's own application page.
   * Norwegian on every page language, his words of 30 November 2026.
   */
  applyDirect: string;
  // The translation note's link to the original advert
  checkSource: string;
  translationNote: string;
  /** ORDER 688: the same note for an advert the employer did not write in Norwegian. */
  translationNoteOther: string;
  back: string;
  // Register and Check if I fit
  registerFree: string;
  registerLead: string;
  yes: string;
  no: string;
  fitFailed: string;
  checking: string;
  answerLeft: (n: number) => string;
  fitsAll: (total: number) => string;
  fitsAdd: (met: number, total: number) => string;
  fitsOther: (met: number, total: number) => string;
  jobsThatFitMe: string;
  // ORDER 695: the three results, the job with nothing to check, and the account window of Keep and Interested
  fitMetAll: string;
  fitMetMost: string;
  fitOtherJobs: (trade: string | null) => string;
  seeTradeJobs: (trade: string | null) => string;
  createProfile: string;
  askCourses: string;
  fitNothingTitle: string;
  fitNothingLead: string;
  met: string;
  missing: string;
  accountKeepTitle: string;
  accountInterestedTitle: string;
  accountLead: string;
  signIn: string;
  markFailed: string;
  // Reasons, Report, Pass, Send
  reason: string;
  cancel: string;
  send: string;
  report: string;
  reportThanks: string;
  reportLead: string;
  reportFailed: string;
  noteWrong: (needed: boolean) => string;
  noteWhy: (needed: boolean) => string;
  keep: string;
  kept: string;
  keepSignInTitle: string;
  keepSignInText: string;
  keepSignIn: string;
  keepNotNow: string;
  interested: string;
  pass: string;
  passed: string;
  whyPass: string;
  passLead: string;
  sendTitle: string;
  sendLead: string;
  copyLink: string;
  linkCopied: string;
  email: string;
  passReasons: Record<PassReason, string>;
  reportReasons: Record<ReportReason, string>;
};

const EN: Texts = {
  langSwitch: "Language",
  notFound: "Job not found",
  openJobs: "Open jobs",
  privateTest: "Private test",
  changePicture: "Change picture (staff)",
  staffOnly: "Seen only by ArbeidMatch staff who are signed in",
  closed: "This job is closed",
  seeEveryJob: "See every open job",
  employerOffers: "What the employer offers",
  pay: "Pay",
  payAtInterview: "Pay discussed at the interview",
  payAgreed: "Agreed with the employer",
  payAgreedCard: "Pay agreed with the employer",
  paySetter: "The employer sets the pay by experience and qualifications.",
  employment: "Employment",
  source: "Source:",
  employerAsks: "What the employer asks for",
  goldTitle: "How ArbeidMatch can recommend you",
  // ORDER 688: what we do for the person, comparing nobody.
  bigAdvantageLabel: "How we help:",
  bigAdvantage: "with a reference from your last supervisor and a complete profile, ArbeidMatch can present you to the employer with your experience and certificates already verified.",
  step1: "Check if I fit shows which requirements you meet",
  step2: "Create your profile with your trade, certificates and last supervisor",
  step3: "With every requirement met, press Recommend me",
  checkIfIFit: "Check if I fit",
  recommendMe: "Recommend me",
  whereTitle: "Where the job is",
  openMap: "Open the map",
  mapOf: (place) => `Map of ${place}`,
  whereText: "When the advert gives only the town, the exact workplace is discussed at the interview.",
  keyFacts: "Key facts",
  language: "Language",
  positionsLabel: "Positions",
  travel: "Travel",
  travelBoth: (value) => `Travel to work and travel to Norway: ${value.charAt(0).toLowerCase()}${value.slice(1)}`,
  asap: "As soon as possible",
  reviewedAsTheyCome: "Applications are reviewed as they come",
  askMinimum: "What is the legal minimum?",
  askTypical: "What is typical?",
  minimumSentence: (sector) => `The lowest pay the law allows in ${sector}.`,
  typicalSentence: (plural, lower, upper) => `Typical for ${plural} in Norway, before tax. Half earn between ${lower} and ${upper}.`,
  typicalSource: (year) => `Statistics Norway, table 11418, ${year}`,
  perMonthNok: (n) => `${n} NOK/month`,
  aboutPosition: "About the position",
  viewsLabel: (n) => `${n} ${n === 1 ? "view" : "views"}`,
  heartsLabel: (n) => `${n} interested`,
  sharesLabel: (n) => `${n} ${n === 1 ? "share" : "shares"}`,
  theWork: "The work",
  housing: "Housing",
  travelToWork: "Travel to work",
  travelToNorway: "Travel to Norway",
  start: "Start",
  hours: "Hours",
  applyBy: "Apply by",
  jobIdFrom: (id) => `Job ID ${id}, from the employer's own advert`,
  moreJobs: (trade) => `More ${trade} jobs`,
  actions: "Actions",
  localEmployer: "local employer",
  jobId: (id) => `Job ID ${id}`,
  applyByLine: (date) => `apply by ${date}`,
  applyRollingLine: "apply as soon as possible, applications are reviewed as they come",
  morePerks: (n) => `and ${n} more`,
  englishWorks: "English works",
  norwegianRequired: "Norwegian required",
  courseHint: "We can recommend a Norwegian course",
  courseText: "This job asks for Norwegian. We can recommend online Norwegian courses.",
  courseButton: "Ask about courses",
  experienceVsCertificate: "Experience vs trade certificate",
  newToday: "New today",
  positions: (n) => `${n} ${n === 1 ? "position" : "positions"}`,
  recruitment: "Recruitment",
  norwegianLabel: "Norwegian:",
  euEea: "EU/EEA",
  checkMyPay: "Check my pay",
  payTitle: "What this role pays you",
  chooseHours: "Choose your hours.",
  hoursAWeek: "Hours a week",
  weekLabel: (key) => (key === "rotation" ? "2 weeks on, 2 off" : `${key} h a week`),
  legalMinimumForYou: "Legal minimum for you",
  perMonth: "Per month, before tax",
  perHour: (rate) => `${rate} NOK/hour`,
  aboutNok: (n) => `about ${n} NOK`,
  workingTimeLabel: "Working time in Norway:",
  workingTime:
    "up to 40 hours a week, often 37.5 by agreement. With a written agreement, days of up to 10 hours; with a collective agreement, up to 12.5 hours. Overtime up to 10 hours a week, paid at least 40 % extra.",
  workingTimeLink: "Arbeidstilsynet, working time",
  rotationNote:
    "Rotation such as 2 weeks on, 2 weeks off works through a collective agreement or an approval from Arbeidstilsynet. Over the period it averages full time, so the monthly pay matches full time.",
  overtimeNote: (h) => `Includes ${h} h overtime a week at the legal 40 % extra.`,
  hoursNote: (h) => `${h} hours a week.`,
  holidayPay: "Holiday pay of at least 10.2 % comes on top.",
  employerAgrees: "The employer agrees the exact pay with you, at this level or higher.",
  seeRates: "See the rates",
  close: "Close",
  applyDirect: "Søk direkte hos arbeidsgiveren",
  checkSource: "Check source",
  translationNote: "This is a translation of the employer's Norwegian advert. If the translation differs, the original advert prevails.",
  translationNoteOther: "This is a translation of the employer's advert. If the translation differs, the original advert prevails.",
  back: "Back",
  registerFree: "Register free",
  registerLead: "Register free with your e-mail. We send you a link to confirm it and finish your profile; this job is saved with it.",
  yes: "Yes",
  no: "No",
  fitFailed: "We could not check right now. Try again in a moment.",
  checking: "Checking...",
  answerLeft: (n) => `Answer the ${n} question${n === 1 ? "" : "s"} left to see your result.`,
  fitsAll: (total) => `You meet all ${total} requirements. Press Recommend me.`,
  fitsAdd: (met, total) => `You meet ${met} of ${total}. What is missing can be added to your profile: register free, add it, and we check again.`,
  fitsOther: (met, total) => `You meet ${met} of ${total}. We recommend candidates who meet all the requirements of this job. See the jobs that fit what you have.`,
  jobsThatFitMe: "Jobs that fit me",
  fitMetAll: "You meet every requirement of this job",
  fitMetMost: "You meet most requirements of this job",
  fitOtherJobs: (trade) => (trade ? `Other ${trade} jobs fit you better` : "Other jobs fit you better"),
  seeTradeJobs: (trade) => (trade ? `See ${trade} jobs` : "See the jobs"),
  createProfile: "Create profile",
  askCourses: "Ask about courses",
  fitNothingTitle: "Create your profile for this job",
  fitNothingLead: "This job names no requirement to check. Create your profile, and with it you can ask ArbeidMatch to recommend you.",
  met: "Met",
  missing: "Missing",
  accountKeepTitle: "Create a profile to keep this job",
  accountInterestedTitle: "Create a profile to show your interest",
  accountLead: "With a profile, the jobs you keep and the ones you are interested in stay in one place, on any device.",
  signIn: "Sign in",
  markFailed: "We could not save it right now. Try again in a moment.",
  reason: "Reason",
  cancel: "Cancel",
  send: "Send",
  report: "Report this advert",
  reportThanks: "Thank you. We check reported adverts as soon as possible.",
  reportLead: "Choose a reason. It goes to our team.",
  reportFailed: "The report could not be sent just now. Please try again.",
  noteWrong: (needed) => (needed ? "What is wrong (required)" : "Anything else (optional)"),
  noteWhy: (needed) => (needed ? "Tell us why (required)" : "Anything else (optional)"),
  keep: "Keep",
  kept: "Kept",
  keepSignInTitle: "Sign in to save",
  keepSignInText: "Sign in, and the jobs you save stay in your profile.",
  keepSignIn: "Sign in",
  keepNotNow: "Not now",
  interested: "Interested",
  pass: "Pass",
  passed: "Passed",
  whyPass: "Why pass?",
  passLead: "Choose a reason. It goes to our team and helps us show better jobs.",
  sendTitle: "Send to a friend",
  sendLead: "Know someone with this trade? Send them the job.",
  copyLink: "Copy link",
  linkCopied: "Link copied",
  email: "E-mail",
  passReasons: { pay: "Pay too low", place: "Too far away", trade: "Not my trade", language: "Language", housing: "No housing", other: "Other" },
  reportReasons: {
    fee: "Asks for money",
    fraud: "Looks like fraud",
    unavailable: "No longer available",
    wrong_info: "Wrong information",
    below_minimum: "Pay below the legal minimum",
    discrimination: "Discrimination",
    other: "Something else",
  },
};

const NO: Texts = {
  langSwitch: "Språk",
  notFound: "Fant ikke jobben",
  openJobs: "Ledige jobber",
  privateTest: "Privat test",
  changePicture: "Bytt bilde (ansatte)",
  staffOnly: "Vises bare for innloggede ansatte i ArbeidMatch",
  closed: "Denne jobben er avsluttet",
  seeEveryJob: "Se alle ledige jobber",
  employerOffers: "Dette tilbyr arbeidsgiveren",
  pay: "Lønn",
  payAtInterview: "Lønn avtales på intervjuet",
  payAgreed: "Avtales med arbeidsgiveren",
  payAgreedCard: "Lønn avtales med arbeidsgiveren",
  paySetter: "Arbeidsgiveren fastsetter lønnen etter erfaring og kvalifikasjoner.",
  employment: "Type ansettelse",
  source: "Kilde:",
  employerAsks: "Dette ber arbeidsgiveren om",
  goldTitle: "Slik kan ArbeidMatch anbefale deg",
  bigAdvantageLabel: "Slik hjelper vi:",
  bigAdvantage: "med en referanse fra din siste leder og en komplett profil kan ArbeidMatch presentere deg for arbeidsgiveren, med erfaring og sertifikater allerede kontrollert.",
  step1: "Passer jeg? viser hvilke krav du oppfyller",
  step2: "Lag profilen din med fag, sertifikater og siste arbeidsleder",
  step3: "Når du oppfyller alle kravene, trykk Anbefal meg",
  checkIfIFit: "Passer jeg?",
  recommendMe: "Anbefal meg",
  whereTitle: "Hvor jobben er",
  openMap: "Åpne kartet",
  mapOf: (place) => `Kart over ${place}`,
  whereText: "Når annonsen bare oppgir stedet, avtales det nøyaktige arbeidsstedet på intervjuet.",
  keyFacts: "Nøkkelinformasjon",
  language: "Språk",
  positionsLabel: "Stillinger",
  travel: "Reise",
  travelBoth: (value) => `Reise til jobb og reise til Norge: ${value.charAt(0).toLowerCase()}${value.slice(1)}`,
  asap: "Snarest",
  reviewedAsTheyCome: "Søknader behandles fortløpende",
  askMinimum: "Hva er minstelønnen?",
  askTypical: "Hva er vanlig?",
  minimumSentence: (sector) => `Den laveste lønnen loven tillater i ${sector}.`,
  typicalSentence: (plural, lower, upper) => `Vanlig for ${plural} i Norge, før skatt. Halvparten tjener mellom ${lower} og ${upper}.`,
  typicalSource: (year) => `Statistisk sentralbyrå, tabell 11418, ${year}`,
  perMonthNok: (n) => `${n} kr/måned`,
  aboutPosition: "Om stillingen",
  viewsLabel: (n) => `${n} ${n === 1 ? "visning" : "visninger"}`,
  heartsLabel: (n) => `${n} interessert`,
  sharesLabel: (n) => `${n} ${n === 1 ? "deling" : "delinger"}`,
  theWork: "Arbeidet",
  housing: "Bolig",
  travelToWork: "Reise til jobb",
  travelToNorway: "Reise til Norge",
  start: "Oppstart",
  hours: "Arbeidstid",
  applyBy: "Søknadsfrist",
  jobIdFrom: (id) => `Jobb-ID ${id}, fra arbeidsgiverens egen annonse`,
  moreJobs: (trade) => `Flere jobber som ${trade}`,
  actions: "Handlinger",
  localEmployer: "lokal arbeidsgiver",
  jobId: (id) => `Jobb-ID ${id}`,
  applyByLine: (date) => `søk innen ${date}`,
  applyRollingLine: "søk snarest, søknadene behandles fortløpende",
  morePerks: (n) => `og ${n} til`,
  englishWorks: "Engelsk holder",
  norwegianRequired: "Krever norsk",
  courseHint: "Vi kan anbefale norskkurs",
  courseText: "Denne jobben krever norsk. Vi kan anbefale norskkurs på nett.",
  courseButton: "Spør om kurs",
  experienceVsCertificate: "Erfaring i stedet for fagbrev",
  newToday: "Ny i dag",
  positions: (n) => `${n} ${n === 1 ? "stilling" : "stillinger"}`,
  recruitment: "Rekruttering",
  norwegianLabel: "Norsk:",
  euEea: "EU/EØS",
  checkMyPay: "Sjekk lønnen min",
  payTitle: "Hva denne stillingen gir deg",
  chooseHours: "Velg arbeidstid.",
  hoursAWeek: "Timer i uken",
  weekLabel: (key) => (key === "rotation" ? "2 uker på, 2 av" : `${String(key).replace(".", ",")} t i uken`),
  legalMinimumForYou: "Allmenngjort minstelønn for deg",
  perMonth: "Per måned, før skatt",
  perHour: (rate) => `${rate.replace(".", ",")} NOK/time`,
  aboutNok: (n) => `ca. ${n} NOK`,
  workingTimeLabel: "Arbeidstid i Norge:",
  workingTime:
    "opptil 40 timer i uken, ofte 37,5 etter avtale. Med skriftlig avtale dager på opptil 10 timer; med tariffavtale opptil 12,5 timer. Overtid opptil 10 timer i uken, med minst 40 % tillegg.",
  workingTimeLink: "Arbeidstilsynet, arbeidstid",
  rotationNote:
    "Rotasjon som 2 uker på og 2 uker av avtales i tariffavtale eller med tillatelse fra Arbeidstilsynet. Over perioden blir det i snitt full stilling, så månedslønnen tilsvarer full stilling.",
  overtimeNote: (h) => `Inkluderer ${h} t overtid i uken med lovens 40 % tillegg.`,
  hoursNote: (h) => `${String(h).replace(".", ",")} timer i uken.`,
  holidayPay: "Feriepenger på minst 10,2 % kommer i tillegg.",
  employerAgrees: "Arbeidsgiveren avtaler den nøyaktige lønnen med deg, på dette nivået eller høyere.",
  seeRates: "Se satsene",
  close: "Lukk",
  applyDirect: "Søk direkte hos arbeidsgiveren",
  checkSource: "Se kilden",
  translationNote: "Dette er en oversettelse av arbeidsgiverens norske annonse. Ved avvik gjelder den originale annonsen.",
  translationNoteOther: "Dette er en oversettelse av arbeidsgiverens annonse. Ved avvik gjelder den originale annonsen.",
  back: "Tilbake",
  registerFree: "Registrer deg gratis",
  registerLead: "Registrer deg gratis med e-posten din. Vi sender deg en lenke for å bekrefte den og fullføre profilen; denne jobben lagres sammen med den.",
  yes: "Ja",
  no: "Nei",
  fitFailed: "Vi fikk ikke sjekket akkurat nå. Prøv igjen om litt.",
  checking: "Sjekker...",
  answerLeft: (n) => (n === 1 ? "Svar på det siste spørsmålet for å se resultatet." : `Svar på de ${n} spørsmålene som gjenstår for å se resultatet.`),
  fitsAll: (total) => `Du oppfyller alle ${total} kravene. Trykk Anbefal meg.`,
  fitsAdd: (met, total) => `Du oppfyller ${met} av ${total}. Det som mangler kan legges til i profilen: registrer deg gratis, legg det til, så sjekker vi igjen.`,
  fitsOther: (met, total) => `Du oppfyller ${met} av ${total}. Vi anbefaler kandidater som oppfyller alle kravene til jobben. Se jobbene som passer det du har.`,
  jobsThatFitMe: "Jobber som passer meg",
  fitMetAll: "Du oppfyller alle kravene til denne jobben",
  fitMetMost: "Du oppfyller de fleste kravene til denne jobben",
  fitOtherJobs: (trade) => (trade ? `Andre jobber som ${trade} passer deg bedre` : "Andre jobber passer deg bedre"),
  seeTradeJobs: (trade) => (trade ? `Se jobber som ${trade}` : "Se jobbene"),
  createProfile: "Opprett profil",
  askCourses: "Spør om kurs",
  fitNothingTitle: "Opprett profilen din for denne jobben",
  fitNothingLead: "Denne jobben nevner ingen krav å sjekke. Opprett profilen din, så kan du be ArbeidMatch om å anbefale deg.",
  met: "Oppfylt",
  missing: "Mangler",
  accountKeepTitle: "Opprett en profil for å lagre denne jobben",
  accountInterestedTitle: "Opprett en profil for å vise interesse",
  accountLead: "Med en profil ligger jobbene du lagrer og dem du er interessert i på ett sted, på alle enheter.",
  signIn: "Logg inn",
  markFailed: "Vi fikk ikke lagret det akkurat nå. Prøv igjen om litt.",
  reason: "Grunn",
  cancel: "Avbryt",
  send: "Send",
  report: "Rapporter denne annonsen",
  reportThanks: "Takk. Vi sjekker rapporterte annonser så snart som mulig.",
  reportLead: "Velg en grunn. Den går til teamet vårt.",
  reportFailed: "Rapporten kunne ikke sendes akkurat nå. Prøv igjen.",
  noteWrong: (needed) => (needed ? "Hva er feil (påkrevd)" : "Noe annet (valgfritt)"),
  noteWhy: (needed) => (needed ? "Fortell oss hvorfor (påkrevd)" : "Noe annet (valgfritt)"),
  keep: "Lagre",
  kept: "Lagret",
  keepSignInTitle: "Logg inn for å lagre",
  keepSignInText: "Logg inn, så blir jobbene du lagrer i profilen din.",
  keepSignIn: "Logg inn",
  keepNotNow: "Ikke nå",
  interested: "Interessert",
  pass: "Ikke for meg",
  passed: "Ikke for meg",
  whyPass: "Hvorfor ikke?",
  passLead: "Velg en grunn. Den går til teamet vårt og hjelper oss å vise bedre jobber.",
  sendTitle: "Send til en venn",
  sendLead: "Kjenner du noen med dette faget? Send dem jobben.",
  copyLink: "Kopier lenken",
  linkCopied: "Lenken er kopiert",
  email: "E-post",
  passReasons: { pay: "For lav lønn", place: "For langt unna", trade: "Ikke mitt fag", language: "Språk", housing: "Ingen bolig", other: "Annet" },
  reportReasons: {
    fee: "Ber om penger",
    fraud: "Ser ut som svindel",
    unavailable: "Ikke lenger ledig",
    wrong_info: "Feil informasjon",
    below_minimum: "Lønn under allmenngjort minstelønn",
    discrimination: "Diskriminering",
    other: "Noe annet",
  },
};

const RO: Texts = {
  langSwitch: "Limba",
  notFound: "Jobul nu a fost găsit",
  openJobs: "Joburi disponibile",
  privateTest: "Test privat",
  changePicture: "Schimbă poza (staff)",
  staffOnly: "Văzut doar de oamenii ArbeidMatch care sunt logați",
  closed: "Acest job s-a închis",
  seeEveryJob: "Vezi toate joburile disponibile",
  employerOffers: "Ce oferă angajatorul",
  pay: "Salariu",
  payAtInterview: "Salariul se discută la interviu",
  payAgreed: "Se stabilește cu angajatorul",
  payAgreedCard: "Salariul se stabilește cu angajatorul",
  paySetter: "Angajatorul stabilește salariul după experiență și calificări.",
  employment: "Tip de angajare",
  source: "Sursa:",
  employerAsks: "Ce cere angajatorul",
  goldTitle: "Cum te poate recomanda ArbeidMatch",
  bigAdvantageLabel: "Cum te ajutăm:",
  bigAdvantage: "cu o referință de la ultimul tău șef și un profil complet, ArbeidMatch te poate prezenta angajatorului cu experiența și certificatele deja verificate.",
  step1: "Mă potrivesc? arată ce cerințe îndeplinești",
  step2: "Îți creezi profilul cu meseria, certificatele și ultimul șef direct",
  step3: "Când îndeplinești toate cerințele, apeși Recomandă-mă",
  checkIfIFit: "Mă potrivesc?",
  recommendMe: "Recomandă-mă",
  whereTitle: "Unde este jobul",
  openMap: "Deschide harta",
  mapOf: (place) => `Harta zonei ${place}`,
  whereText: "Când anunțul dă doar localitatea, locul exact de muncă se discută la interviu.",
  keyFacts: "Pe scurt",
  language: "Limba",
  positionsLabel: "Posturi",
  travel: "Drumul",
  travelBoth: (value) => `Drumul la lucru și drumul până în Norvegia: ${value.charAt(0).toLowerCase()}${value.slice(1)}`,
  asap: "Cât mai curând",
  reviewedAsTheyCome: "Candidaturile se analizează pe măsură ce vin",
  askMinimum: "Care este minimul legal?",
  askTypical: "Cât se câștigă de obicei?",
  minimumSentence: (sector) => `Cel mai mic salariu permis de lege în ${sector}.`,
  typicalSentence: (plural, lower, upper) => `Tipic pentru meseria de ${plural} în Norvegia, înainte de impozit. Jumătate câștigă între ${lower} și ${upper}.`,
  typicalSource: (year) => `Statistics Norway, tabelul 11418, ${year}`,
  perMonthNok: (n) => `${n} NOK/lună`,
  aboutPosition: "Despre post",
  viewsLabel: (n) => `${n} ${n === 1 ? "vizualizare" : "vizualizări"}`,
  heartsLabel: (n) => `${n} interesați`,
  sharesLabel: (n) => `${n} ${n === 1 ? "distribuire" : "distribuiri"}`,
  theWork: "Munca",
  housing: "Cazare",
  travelToWork: "Drumul la lucru",
  travelToNorway: "Drumul până în Norvegia",
  start: "Data începerii",
  hours: "Program",
  applyBy: "Aplică până la",
  jobIdFrom: (id) => `ID job ${id}, din anunțul angajatorului`,
  moreJobs: (trade) => `Mai multe joburi de ${trade}`,
  actions: "Acțiuni",
  localEmployer: "angajator local",
  jobId: (id) => `ID job ${id}`,
  applyByLine: (date) => `aplică până la ${date}`,
  applyRollingLine: "aplică cât mai curând, candidaturile se analizează pe măsură ce vin",
  morePerks: (n) => `și încă ${n}`,
  englishWorks: "Merge și engleza",
  norwegianRequired: "Necesită norvegiană",
  courseHint: "Îți putem recomanda un curs de norvegiană",
  courseText: "Acest job cere norvegiană. Îți putem recomanda cursuri online de norvegiană.",
  courseButton: "Întreabă despre cursuri",
  experienceVsCertificate: "Experiența în locul certificatului de calificare",
  newToday: "Nou azi",
  positions: (n) => (n === 1 ? "1 post" : `${n} posturi`),
  recruitment: "Recrutare",
  norwegianLabel: "În norvegiană:",
  euEea: "UE/SEE",
  checkMyPay: "Verifică salariul",
  payTitle: "Cât câștigi pe acest post",
  chooseHours: "Alege programul.",
  hoursAWeek: "Ore pe săptămână",
  weekLabel: (key) => (key === "rotation" ? "2 săptămâni lucru, 2 libere" : `${String(key).replace(".", ",")} h pe săptămână`),
  legalMinimumForYou: "Minimul legal pentru tine",
  perMonth: "Pe lună, înainte de impozit",
  perHour: (rate) => `${rate.replace(".", ",")} NOK/oră`,
  aboutNok: (n) => `circa ${n} NOK`,
  workingTimeLabel: "Timpul de lucru în Norvegia:",
  workingTime:
    "până la 40 de ore pe săptămână, adesea 37,5 prin acord. Cu acord scris, zile de până la 10 ore; cu contract colectiv, până la 12,5 ore. Ore suplimentare până la 10 pe săptămână, plătite cu cel puțin 40 % în plus.",
  workingTimeLink: "Arbeidstilsynet, timpul de lucru",
  rotationNote:
    "Rotația, de exemplu 2 săptămâni lucru și 2 libere, se face prin contract colectiv sau cu aprobarea Arbeidstilsynet. Pe toată perioada, media este normă întreagă, deci salariul lunar este cel de normă întreagă.",
  overtimeNote: (h) => `Include ${h} h suplimentare pe săptămână, cu sporul legal de 40 %.`,
  hoursNote: (h) => `${String(h).replace(".", ",")} ore pe săptămână.`,
  holidayPay: "Indemnizația de concediu de cel puțin 10,2 % se adaugă.",
  employerAgrees: "Angajatorul stabilește cu tine salariul exact, la acest nivel sau mai mare.",
  seeRates: "Vezi tarifele",
  close: "Închide",
  applyDirect: "Søk direkte hos arbeidsgiveren",
  checkSource: "Vezi sursa",
  translationNote: "Aceasta este o traducere a anunțului în norvegiană al angajatorului. Dacă traducerea diferă, prevalează anunțul original.",
  translationNoteOther: "Aceasta este o traducere a anunțului angajatorului. Dacă traducerea diferă, prevalează anunțul original.",
  back: "Înapoi",
  registerFree: "Înregistrare gratuită",
  registerLead: "Înregistrează-te gratuit cu e-mailul tău. Îți trimitem un link ca să-l confirmi și să-ți completezi profilul; jobul acesta rămâne salvat cu el.",
  yes: "Da",
  no: "Nu",
  fitFailed: "Nu am putut verifica acum. Încearcă din nou peste puțin timp.",
  checking: "Verificăm...",
  answerLeft: (n) => (n === 1 ? "Răspunde la ultima întrebare ca să vezi rezultatul." : `Răspunde la cele ${n} întrebări rămase ca să vezi rezultatul.`),
  fitsAll: (total) => `Îndeplinești toate cele ${total} cerințe. Apasă Recomandă-mă.`,
  fitsAdd: (met, total) => `Îndeplinești ${met} din ${total}. Ce lipsește poate fi adăugat în profil: înregistrează-te gratuit, adaugă și verificăm din nou.`,
  fitsOther: (met, total) => `Îndeplinești ${met} din ${total}. Recomandăm candidații care îndeplinesc toate cerințele jobului. Vezi joburile potrivite pentru ce ai.`,
  jobsThatFitMe: "Joburi potrivite pentru mine",
  fitMetAll: "Îndeplinești toate cerințele acestui job",
  fitMetMost: "Îndeplinești majoritatea cerințelor acestui job",
  fitOtherJobs: (trade) => (trade ? `Alte joburi de ${trade} ți se potrivesc mai bine` : "Alte joburi ți se potrivesc mai bine"),
  seeTradeJobs: (trade) => (trade ? `Vezi joburi de ${trade}` : "Vezi joburile"),
  createProfile: "Creează profil",
  askCourses: "Întreabă de cursuri",
  fitNothingTitle: "Creează-ți profilul pentru acest job",
  fitNothingLead: "Jobul acesta nu numește nicio cerință de verificat. Creează-ți profilul și cu el poți cere ArbeidMatch să te recomande.",
  met: "Îndeplinit",
  missing: "Lipsește",
  accountKeepTitle: "Creează un profil ca să păstrezi acest job",
  accountInterestedTitle: "Creează un profil ca să-ți arăți interesul",
  accountLead: "Cu un profil, joburile păstrate și cele care te interesează stau într-un singur loc, pe orice dispozitiv.",
  signIn: "Intră în cont",
  markFailed: "Nu am putut salva acum. Încearcă din nou peste puțin timp.",
  reason: "Motiv",
  cancel: "Renunță",
  send: "Trimite",
  report: "Raportează acest anunț",
  reportThanks: "Mulțumim. Verificăm anunțurile raportate cât mai curând posibil.",
  reportLead: "Alege un motiv. Ajunge la echipa noastră.",
  reportFailed: "Raportarea nu a putut fi trimisă acum. Încearcă din nou.",
  noteWrong: (needed) => (needed ? "Ce este greșit (obligatoriu)" : "Altceva (opțional)"),
  noteWhy: (needed) => (needed ? "Spune-ne de ce (obligatoriu)" : "Altceva (opțional)"),
  keep: "Păstrează",
  kept: "Păstrat",
  keepSignInTitle: "Intră în cont ca să salvezi",
  keepSignInText: "Intră în cont, iar joburile pe care le salvezi rămân în profilul tău.",
  keepSignIn: "Intră în cont",
  keepNotNow: "Nu acum",
  interested: "Interesat",
  pass: "Nu mă interesează",
  passed: "Nu mă interesează",
  whyPass: "De ce nu?",
  passLead: "Alege un motiv. Ajunge la echipa noastră și ne ajută să arătăm joburi mai bune.",
  sendTitle: "Trimite unui prieten",
  sendLead: "Cunoști pe cineva cu această meserie? Trimite-i jobul.",
  copyLink: "Copiază linkul",
  linkCopied: "Link copiat",
  email: "E-mail",
  passReasons: { pay: "Salariu prea mic", place: "Prea departe", trade: "Nu e meseria mea", language: "Limba", housing: "Fără cazare", other: "Altceva" },
  reportReasons: {
    fee: "Cere bani",
    fraud: "Pare fraudă",
    unavailable: "Nu mai este disponibil",
    wrong_info: "Informații greșite",
    below_minimum: "Salariu sub minimul legal",
    discrimination: "Discriminare",
    other: "Altceva",
  },
};

export const MARKET_TEXTS: Record<MarketLang, Texts> = { en: EN, no: NO, ro: RO };

/** Romanian trade names; RecOS sends English and Norwegian, and a trade missing here reads in English. */
const TRADE_RO: Record<string, string> = {
  electrician: "electrician",
  plumber: "instalator",
  welder: "sudor",
  carpenter: "tâmplar-dulgher",
  concrete_worker: "betonist",
  scaffolder: "schelar",
  mason: "zidar",
  painter: "zugrav",
  tiler_floor: "faianțar",
  roofer: "montator acoperișuri",
  insulation: "izolator",
  machine_operator: "operator utilaje",
  mechanic: "mecanic",
};

/** The trade in the page's language, lower case, as the card's header and the "More ... jobs" line use it. */
export function tradeName(trade: { key: string; en: string; no: string }, lang: MarketLang): string {
  if (lang === "no") return trade.no || trade.en;
  if (lang === "ro") return TRADE_RO[trade.key] ?? trade.en;
  return trade.en;
}

/**
 * ORDER 709: the small gold line over a market job's card, the domain of its
 * trade, as our own cards carry their category ("Construction"). Null for a
 * trade not listed here: the card then says "Open position", as ours do.
 */
type MarketDomain = "construction" | "automotive" | "electrical" | "industry" | "logistics" | "cleaning";
const DOMAIN_OF_TRADE: Readonly<Record<string, MarketDomain>> = {
  carpenter: "construction",
  concrete_worker: "construction",
  concrete: "construction",
  scaffolder: "construction",
  mason: "construction",
  bricklayer: "construction",
  painter: "construction",
  tiler_floor: "construction",
  tiler: "construction",
  roofer: "construction",
  insulation: "construction",
  plumber: "construction",
  machine_operator: "construction",
  construction: "construction",
  construction_helper: "construction",
  mechanic: "automotive",
  electrician: "electrical",
  welder: "industry",
  production: "industry",
  driver: "logistics",
  warehouse: "logistics",
  cleaner: "cleaning",
};
const DOMAIN_WORDS: Record<MarketDomain, Record<MarketLang, string>> = {
  construction: { en: "Construction", no: "Bygg og anlegg", ro: "Construcții" },
  automotive: { en: "Automotive", no: "Bil", ro: "Auto" },
  electrical: { en: "Electrical", no: "Elektro", ro: "Electric" },
  industry: { en: "Industry", no: "Industri", ro: "Industrie" },
  logistics: { en: "Logistics", no: "Logistikk", ro: "Logistică" },
  cleaning: { en: "Cleaning", no: "Renhold", ro: "Curățenie" },
};

export function marketDomain(tradeKey: string, lang: MarketLang): string | null {
  const d = DOMAIN_OF_TRADE[tradeKey];
  return d ? DOMAIN_WORDS[d][lang] : null;
}

/** ORDER 709: the building trades draw a hammer in an empty photo slot, every other trade the wrench (the approved mockup). */
export function isBuildingTrade(tradeKey: string): boolean {
  return DOMAIN_OF_TRADE[tradeKey] === "construction";
}

export function capitalised(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

/**
 * What the /jobs list says itself, in the chosen language (ORDER 514, rule 7).
 * Our own adverts keep the words they were written in; only the frame around
 * them, the market cards and the fixed labels on our cards follow the switch.
 */
export type ListTexts = {
  /**
   * ORDER 688: the headline names the kind of work, never a count "in Norway"
   * (which read as if those were all the jobs in Norway); the live count stands
   * in the small line under it.
   */
  headline: string;
  openToday: (open: number) => string;
  /** The page title and meta description of /jobs. */
  metaTitle: string;
  metaDescription: string;
  /** Our own card's place when the advert names none. */
  norway: string;
  dsbCertified: string;
  matching: (count: number) => string;
  searchResults: string;
  lede: string;
  trade: string;
  location: string;
  clearFilters: string;
  all: string;
  filterJobs: string;
  couldNotLoad: string;
  nothingOpen: string;
  alsoOpen: string;
  otherLists: string;
  signupTitle: string;
  signupLead: string;
  createProfile: string;
  chooseAlerts: string;
  openPosition: string;
  payInAdvert: string;
  payAtInterview: string;
  employedByUs: string;
  networkPartner: string;
  /** ORDER 602: the Share button on our own jobs, its window, and the three numbers read aloud. */
  share: string;
  shareTitle: string;
  shareLead: string;
  /** His words, 19 December 2026: the share carries its own text, and the first comment. */
  copyText: string;
  textCopied: string;
  fbHint: string;
  copyComment: string;
  commentCopied: string;
  /** After the phone's own share sheet: the first comment, one tap away. */
  phoneComment: string;
  numbers: (views: number, likes: number, shares: number) => string;
};

export const LIST_TEXTS: Record<MarketLang, ListTexts> = {
  en: {
    headline: "Jobs in Norway for skilled trades",
    openToday: (n) => `${n} open today. New ones are added every day.`,
    metaTitle: "Jobs in Norway for skilled trades | ArbeidMatch",
    metaDescription: "Jobs in Norway for EU/EEA tradespeople: carpenters, bricklayers, car mechanics, welders and electricians. New ones are added every day.",
    norway: "Norway",
    dsbCertified: "DSB certified",
    matching: (n) => `${n} matching ${n === 1 ? "job" : "jobs"}`,
    searchResults: "Search results",
    lede: "Work for people with a trade. What each job runs on, and for how long, is written in the advert itself. Open to EU and EEA citizens with a passport or national ID card.",
    trade: "Trade",
    location: "Location",
    clearFilters: "Clear filters",
    all: "All",
    filterJobs: "Filter jobs",
    couldNotLoad: "The jobs could not be loaded just now. Please try again shortly.",
    nothingOpen: "Nothing open here at the moment.",
    alsoOpen: "Also open",
    otherLists: "Other open lists",
    signupTitle: "Ready for the next job?",
    signupLead: "Create your profile with your trade, certificates and last supervisor. A complete profile is ready for every job that fits you.",
    createProfile: "Create your profile",
    chooseAlerts: "Choose your job alerts",
    openPosition: "Open position",
    payInAdvert: "Pay in the advert",
    payAtInterview: "Agreed at interview",
    employedByUs: "Employed by ArbeidMatch",
    networkPartner: "Employed by our network partner",
    share: "Share",
    shareTitle: "Share this job",
    shareLead: "Send it to someone it could suit.",
    copyText: "Copy text and link",
    textCopied: "Text and link copied",
    fbHint: "The post text is copied: paste it into the Facebook post, then copy the first comment.",
    copyComment: "Copy first comment",
    commentCopied: "Comment copied",
    phoneComment: "Posted it on Facebook? Copy the first comment and paste it under the post.",
    numbers: (v, l, s) => `${v} ${v === 1 ? "view" : "views"}, ${l} ${l === 1 ? "like" : "likes"}, ${s} ${s === 1 ? "share" : "shares"}`,
  },
  no: {
    headline: "Jobber i Norge for fagfolk",
    openToday: (n) => `${n} ledige i dag. Nye legges til hver dag.`,
    metaTitle: "Jobber i Norge for fagfolk | ArbeidMatch",
    metaDescription: "Jobber i Norge for fagfolk fra EU/EØS: tømrere, murere, bilmekanikere, sveisere og elektrikere. Nye legges til hver dag.",
    norway: "Norge",
    dsbCertified: "DSB-godkjent",
    matching: (n) => `${n} treff`,
    searchResults: "Søkeresultater",
    lede: "Arbeid for folk med fag. Hva hver jobb går ut på, og hvor lenge, står i selve annonsen. Åpen for EU- og EØS-borgere med pass eller nasjonalt ID-kort.",
    trade: "Fag",
    location: "Sted",
    clearFilters: "Fjern filtre",
    all: "Alle",
    filterJobs: "Filtrer jobber",
    couldNotLoad: "Jobbene kunne ikke lastes akkurat nå. Prøv igjen om litt.",
    nothingOpen: "Ingenting ledig her akkurat nå.",
    alsoOpen: "Også ledige",
    otherLists: "Andre lister med ledige jobber",
    signupTitle: "Klar for neste jobb?",
    signupLead: "Opprett profilen din og fullfør den med fag, sertifikater og siste leder. En komplett profil er klar for hver jobb som passer deg.",
    createProfile: "Lag profilen din",
    chooseAlerts: "Velg jobbvarsler",
    openPosition: "Ledig stilling",
    payInAdvert: "Lønn står i annonsen",
    payAtInterview: "Avtales på intervjuet",
    employedByUs: "Ansatt i ArbeidMatch",
    networkPartner: "Ansatt hos vår nettverkspartner",
    share: "Del",
    shareTitle: "Del denne jobben",
    shareLead: "Send den til noen den kan passe for.",
    copyText: "Kopier tekst og lenke",
    textCopied: "Tekst og lenke kopiert",
    fbHint: "Teksten er kopiert: lim den inn i Facebook-innlegget, og kopier så første kommentar.",
    copyComment: "Kopier første kommentar",
    commentCopied: "Kommentaren er kopiert",
    phoneComment: "Delt på Facebook? Kopier første kommentar og lim den inn under innlegget.",
    numbers: (v, l, s) => `${v} ${v === 1 ? "visning" : "visninger"}, ${l} liker, ${s} ${s === 1 ? "deling" : "delinger"}`,
  },
  ro: {
    headline: "Joburi în Norvegia pentru meseriași",
    openToday: (n) => `${n} deschise azi. Se adaugă altele în fiecare zi.`,
    metaTitle: "Joburi în Norvegia pentru meseriași | ArbeidMatch",
    metaDescription: "Joburi în Norvegia pentru meseriași din UE/SEE: dulgheri, zidari, mecanici auto, sudori și electricieni. Se adaugă altele în fiecare zi.",
    norway: "Norvegia",
    dsbCertified: "Autorizat DSB",
    matching: (n) => `${n} ${n === 1 ? "rezultat" : "rezultate"}`,
    searchResults: "Rezultatele căutării",
    lede: "Muncă pentru oameni cu o meserie. Ce presupune fiecare job și cât durează scrie în anunț. Deschise cetățenilor UE și SEE cu pașaport sau carte de identitate.",
    trade: "Meserie",
    location: "Locul",
    clearFilters: "Șterge filtrele",
    all: "Toate",
    filterJobs: "Filtrează joburile",
    couldNotLoad: "Joburile nu au putut fi încărcate acum. Încearcă din nou puțin mai târziu.",
    nothingOpen: "Nimic disponibil aici acum.",
    alsoOpen: "Alte liste",
    otherLists: "Alte liste cu joburi disponibile",
    signupTitle: "Pregătit pentru următorul job?",
    signupLead: "Creează-ți profilul și completează-l cu meseria, certificatele și ultimul supervizor. Un profil complet este pregătit pentru fiecare job potrivit.",
    createProfile: "Creează-ți profilul",
    chooseAlerts: "Alege alertele de joburi",
    openPosition: "Post disponibil",
    payInAdvert: "Salariul e în anunț",
    payAtInterview: "Se stabilește la interviu",
    employedByUs: "Angajat de ArbeidMatch",
    networkPartner: "Angajat de partenerul nostru din rețea",
    share: "Distribuie",
    shareTitle: "Distribuie acest job",
    shareLead: "Trimite-l cuiva căruia i s-ar potrivi.",
    copyText: "Copiază textul și linkul",
    textCopied: "Text și link copiate",
    fbHint: "Textul postării e copiat: lipește-l în postarea de pe Facebook, apoi copiază primul comentariu.",
    copyComment: "Copiază primul comentariu",
    commentCopied: "Comentariu copiat",
    phoneComment: "Ai postat pe Facebook? Copiază primul comentariu și lipește-l sub postare.",
    numbers: (v, l, s) => `${v} ${v === 1 ? "vizualizare" : "vizualizări"}, ${l} aprecieri, ${s} ${s === 1 ? "distribuire" : "distribuiri"}`,
  },
};

/**
 * ORDER 688: the trade and industry names of the filter pills on /jobs (our own
 * names, lib/trades.ts and the board's industries), in the list's language. A
 * town is a name and stays as it is; a word missing here stays in English.
 */
const FACET_WORDS: Record<string, { no: string; ro: string }> = {
  "Car mechanic": { no: "Bilmekaniker", ro: "Mecanic auto" },
  Electrician: { no: "Elektriker", ro: "Electrician" },
  Bricklayer: { no: "Murer", ro: "Zidar" },
  "Concrete worker": { no: "Betongarbeider", ro: "Betonist" },
  Carpenter: { no: "Tømrer", ro: "Dulgher" },
  Painter: { no: "Maler", ro: "Zugrav" },
  Welder: { no: "Sveiser", ro: "Sudor" },
  Plumber: { no: "Rørlegger", ro: "Instalator" },
  Scaffolder: { no: "Stillasbygger", ro: "Schelar" },
  Tiler: { no: "Flislegger", ro: "Faianțar" },
  Roofer: { no: "Taktekker", ro: "Montator acoperișuri" },
  Plasterer: { no: "Gipsmontør", ro: "Montator rigips" },
  "Factory worker": { no: "Fabrikkarbeider", ro: "Muncitor în fabrică" },
  "Machine operator": { no: "Maskinoperatør", ro: "Operator utilaje" },
  "Warehouse worker": { no: "Lagermedarbeider", ro: "Lucrător în depozit" },
  Driver: { no: "Sjåfør", ro: "Șofer" },
  "General labourer": { no: "Hjelpearbeider", ro: "Muncitor necalificat" },
  "Building and civil works": { no: "Bygg og anlegg", ro: "Construcții civile" },
  "Car workshops": { no: "Bilverksted", ro: "Service auto" },
  "Industry and manufacturing": { no: "Industri og produksjon", ro: "Industrie și producție" },
  "Electrical installation": { no: "Elektro", ro: "Instalații electrice" },
};

/** "Carpenter, Bergen" on a Norwegian list reads "Tømrer, Bergen". */
export function facetPillLabel(label: string, lang: MarketLang): string {
  if (lang === "en") return label;
  return label
    .split(", ")
    .map((part) => FACET_WORDS[part]?.[lang] ?? part)
    .join(", ");
}

/**
 * ORDER 693: the job list's three views and the few words each item carries,
 * from the mockup he approved on 2 December 2026 (List, Cards, Compact).
 */
export type ListView = "list" | "cards" | "compact";
export const LIST_VIEWS: readonly ListView[] = ["list", "cards", "compact"];

export type ViewTexts = {
  /** The switch, read aloud. */
  viewLabel: string;
  views: Record<ListView, string>;
  /** Once above the list, left of the switch. */
  withLocalEmployers: string;
  housingProvided: string;
  /** The apply-by line of List and Cards. */
  applyAsap: string;
  applyBy: (date: string) => string;
  /** The same, written short in Compact. */
  asapShort: string;
  byShort: (date: string) => string;
};

const SHORT_MONTHS: Record<MarketLang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  no: ["jan.", "feb.", "mars", "apr.", "mai", "juni", "juli", "aug.", "sep.", "okt.", "nov.", "des."],
  ro: ["ian.", "feb.", "mar.", "apr.", "mai", "iun.", "iul.", "aug.", "sep.", "oct.", "nov.", "dec."],
};

/** ORDER 693: a yyyy-mm-dd date written short ("17 Dec 2026", "17. des. 2026", "17 dec. 2026"); null when it is not one. */
export function shortDateText(iso: string | null | undefined, lang: MarketLang): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso ?? "").trim());
  if (!m) return null;
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return lang === "no" ? `${day}. ${SHORT_MONTHS.no[month]} ${m[1]}` : `${day} ${SHORT_MONTHS[lang][month]} ${m[1]}`;
}

export const VIEW_TEXTS: Record<MarketLang, ViewTexts> = {
  en: {
    viewLabel: "View",
    views: { list: "List", cards: "Cards", compact: "Compact" },
    withLocalEmployers: "With local employers in Norway",
    housingProvided: "Housing provided",
    applyAsap: "Apply as soon as possible",
    applyBy: (d) => `Apply by ${d}`,
    asapShort: "As soon as possible",
    byShort: (d) => `By ${d}`,
  },
  no: {
    viewLabel: "Visning",
    views: { list: "Liste", cards: "Kort", compact: "Kompakt" },
    withLocalEmployers: "Hos lokale arbeidsgivere i Norge",
    housingProvided: "Bolig ordnet",
    applyAsap: "Søk snarest",
    applyBy: (d) => `Søk innen ${d}`,
    asapShort: "Snarest",
    byShort: (d) => `Innen ${d}`,
  },
  ro: {
    viewLabel: "Afișare",
    views: { list: "Listă", cards: "Carduri", compact: "Compact" },
    withLocalEmployers: "La angajatori locali din Norvegia",
    housingProvided: "Cazare asigurată",
    applyAsap: "Aplică cât mai curând",
    applyBy: (d) => `Aplică până la ${d}`,
    asapShort: "Cât mai curând",
    byShort: (d) => `Până la ${d}`,
  },
};
