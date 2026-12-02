import type { Level, PayLang } from "./pure";
import type { Cert, Experience } from "./types";

/**
 * The pay check's words (ORDER 697), English and Norwegian, as the approved
 * mockup of 2 December 2026 writes them in English. The figures are never in
 * here: each text that carries one takes it as an argument.
 */

const FIELDS_NO: Record<string, string> = {
  Construction: "Bygg",
  "Civil works": "Anlegg",
  Industry: "Industri",
  Logistics: "Logistikk",
  Fish: "Fisk",
  Auto: "Bil",
  "Other jobs": "Andre jobber",
};

export function fieldName(field: string, lang: PayLang): string {
  return lang === "no" ? FIELDS_NO[field] ?? field : field;
}

export const EXP_LABEL: Record<PayLang, Record<Experience, string>> = {
  en: { lt1: "Under 1 year", "1to5": "1-5 years", "6plus": "6+ years" },
  no: { lt1: "Under 1 år", "1to5": "1-5 år", "6plus": "6+ år" },
};

export const LEVEL_LABEL: Record<PayLang, Record<Level, string>> = {
  en: { Professional: "Professional", Intermediate: "Intermediate", Basic: "Basic", None: "None" },
  no: { Professional: "Flytende", Intermediate: "Middels", Basic: "Grunnleggende", None: "Ingen" },
};

export const CERT_OPTIONS: Record<PayLang, { v: Cert; b: string; s?: string }[]> = {
  en: [
    { v: "approved", b: "Yes, approved in Norway", s: "Norwegian, or a foreign one that Norway has approved" },
    { v: "own", b: "Yes, from my country", s: "Not approved in Norway yet" },
    { v: "none", b: "No certificate" },
  ],
  no: [
    { v: "approved", b: "Ja, godkjent i Norge", s: "Norsk, eller et utenlandsk som Norge har godkjent" },
    { v: "own", b: "Ja, fra mitt land", s: "Ikke godkjent i Norge ennå" },
    { v: "none", b: "Ikke fagbrev" },
  ],
};

export const CERT_SUMMARY: Record<PayLang, Record<Cert, string>> = {
  en: { approved: "Certificate approved in Norway", own: "Certificate from my country", none: "Experience" },
  no: { approved: "Fagbrev godkjent i Norge", own: "Fagbrev fra mitt land", none: "Erfaring" },
};

type Texts = {
  hiring: string;
  trust: [string, string];
  rail: [string, string, string, string];
  back: string;
  next: [string, string];
  foot: string;
  introHead: (trade: string | null) => [string, string];
  introSub: (n: number) => string;
  seeMySalary: string;
  eyebrow: string;
  questions: Record<"field" | "trade" | "exp" | "cert" | "eng" | "nor", string>;
  togo: (n: number) => string;
  slipTitle: string;
  yourTrade: string;
  unitLegal: string;
  unitTypical: string;
  typicalMonth: string;
  notCounted: string;
  ownTools: string;
  travelDay: string;
  netMonth: string;
  netIndividual: string;
  netBasis: (legal: boolean, week: string, taxPct: string) => string;
  netIndividualBasis: string;
  monthSource: (year: number) => string;
  homeLabel: string;
  homeUnit: string;
  homePlaceholder: string;
  currency: string;
  zero: string;
  middle: string;
  close: string;
  openJobs: (n: number) => string;
  resultHead: [string, string];
  change: string;
  noLanguage: [string, string];
  skilledBox: (skilled: string, now: string) => [string, string];
  buildingBox: (now: string, skilled: string) => [string, string];
  howTitle: string;
  howSub: (parts: { add: boolean; work: boolean }) => string;
  officialFigures: string;
  again: string;
  close_: string;
  sections: { ot: string; add: string; mv: string; work: (trade: string) => string; src: string };
  overtimeLeast: (v: string) => string;
  overtimeBuilding: (a: string, b: string) => string;
  agreementBound: string;
  zoneLabel: string;
  drive: { own: string; employer: string };
  travelAdds: (v: string) => string;
  travelNone: string;
  toolsQ: string;
  yes: string;
  no: string;
  toolsAdds: (v: string) => string;
  toolsRate: (v: string) => string;
  certStep: (v: string) => string;
  yearStep: (v: string) => string;
  tierLine: (label: string, v: string) => string;
  supplementLine: (label: string, v: string) => string;
  leadOther: string;
  language: string;
  curriculum: string;
  srcRates: (date: string) => string;
  srcMonth: (week: string, hours: string) => string;
  srcSkilled: string;
  srcTypicalHour: (hours: string) => string;
  srcAgreement: string;
  readyHead: [string, string];
  jobsCount: (trade: string) => string;
  noJobs: (trade: string) => string;
  newsletter: string;
  readyCard: [string, string];
  openNow: string;
  readyTag: string;
  toSignUp: string;
  unavailable: string;
};

export const TEXTS: Record<PayLang, Texts> = {
  en: {
    hiring: "Hiring?",
    trust: ["Free for job seekers", "We contact you"],
    rail: ["1 Pay", "2 Jobs", "3 Sign up", "4 Profile"],
    back: "Back",
    next: ["See my jobs", "Continue"],
    foot: "Official figures: Norwegian law and Statistics Norway.",
    introHead: (trade) => (trade ? [`What does a ${trade.toLowerCase()} earn`, "in Norway?"] : ["What is your salary", "in Norway?"]),
    introSub: (n) => `${n === 4 ? "Four" : "Six"} short answers. Your figure at the end.`,
    seeMySalary: "See my salary",
    eyebrow: "WHAT IS YOUR SALARY IN NORWAY?",
    questions: {
      field: "Where do you work?",
      trade: "What is your trade?",
      exp: "How long in the trade?",
      cert: "Do you have a trade certificate?",
      eng: "How is your English?",
      nor: "How is your Norwegian?",
    },
    togo: (n) => `${n} ${n === 1 ? "ANSWER" : "ANSWERS"} TO YOUR FIGURE`,
    slipTitle: "PAY ESTIMATE",
    yourTrade: "YOUR TRADE",
    unitLegal: "LEGAL MINIMUM, PER HOUR",
    unitTypical: "TYPICAL, PER HOUR",
    typicalMonth: "Typical month",
    notCounted: "not counted yet",
    ownTools: "Own tools, a month",
    travelDay: "Travel, a day",
    netMonth: "Net a month",
    netIndividual: "set individually",
    netBasis: (legal, week, taxPct) => `${legal ? "At the legal minimum" : "At the middle of the trade"}, ${week} hours a week, after ${taxPct} % tax.`,
    netIndividualBasis: "Above the yearly limit of the PAYE scheme the tax is set individually.",
    monthSource: (year) => `Typical month: the middle half of full-time pay before tax, Statistics Norway ${year}.`,
    homeLabel: "YOUR PAY NOW?",
    homeUnit: "PER MONTH, AFTER TAX",
    homePlaceholder: "Type it here",
    currency: "Currency",
    zero: "From zero, everything is a raise.",
    middle: "The middle of the trade pays",
    close: "Close to your pay now",
    openJobs: (n) => `${n} open ${n === 1 ? "job" : "jobs"} for this trade on our list today`,
    resultHead: ["Your salary", "in Norway."],
    change: "Change",
    noLanguage: ["Our employers ask for English or Norwegian.", "Come back when you follow simple instructions in one of them."],
    skilledBox: (skilled, now) => [`The skilled rate is ${skilled} kr an hour.`, `It counts once your certificate is a trade certificate in Norway. Until then the law gives ${now}.`],
    buildingBox: (now, skilled) => ["Your trade certificate counts once Norway approves it.", `Until then the law gives ${now} kr an hour. With the approval it gives ${skilled}.`],
    howTitle: "How this is calculated",
    howSub: ({ add, work }) => `Overtime, ${add ? "travel and tools, " : ""}what moves your pay${work ? ", the work" : ""}, sources.`,
    officialFigures: "Official figures: Norwegian law and Statistics Norway.",
    again: "Try another trade",
    close_: "Close",
    sections: {
      ot: "Working hours and overtime",
      add: "Travel and tools",
      mv: "What moves your pay",
      work: (trade) => `What a ${trade.toLowerCase()} does`,
      src: "Sources",
    },
    overtimeLeast: (v) => `One overtime hour for you: at least ${v} kr`,
    overtimeBuilding: (a, b) => `One overtime hour for you: ${a} kr at 50 %, ${b} kr at 100 %`,
    agreementBound: "AGREEMENT: applies in firms bound by the collective agreement for the building trades.",
    zoneLabel: "From where you live to the site",
    drive: { own: "I drive", employer: "Employer drives" },
    travelAdds: (v) => `Adds ${v} kr a day`,
    travelNone: "Under 7.5 km nothing is added",
    toolsQ: "Do you bring your own hand tools?",
    yes: "Yes",
    no: "No",
    toolsAdds: (v) => `Adds about ${v} kr a month`,
    toolsRate: (v) => `${v} kr for each hour worked when you do`,
    certStep: (v) => `Trade certificate, Norwegian or approved in Norway: +${v} kr an hour`,
    yearStep: (v) => `One year in the trade: +${v} kr an hour`,
    tierLine: (label, v) => `${label}: ${v} kr an hour`,
    supplementLine: (label, v) => `${label}: +${v} kr an hour`,
    leadOther: "Leading a team: agreed with the employer",
    language: "Language: no rate depends on it, more jobs open with it",
    curriculum: "From the Norwegian curriculum for the trade.",
    srcRates: (date) => `Rates: Norges Bank, ${date}`,
    srcMonth: (week, hours) => `A month: ${week} hours a week, 52 weeks, 12 months = ${hours} hours`,
    srcSkilled: "Skilled: a Norwegian trade certificate, or a foreign one approved in Norway",
    srcTypicalHour: (hours) => `Per hour: the middle of the month divided by ${hours} hours`,
    srcAgreement: "in firms bound by it",
    readyHead: ["Get on the", "Ready list."],
    jobsCount: (trade) => `open jobs for ${trade.toLowerCase()}s on our list today`,
    noJobs: (trade) => `There is no open job for ${trade.toLowerCase()}s on our list right now.`,
    newsletter: "Get new jobs by e-mail",
    readyCard: ["READY LIST", "ArbeidMatch can present you to the employer, with your experience and certificates verified"],
    openNow: "Open now",
    readyTag: "READY",
    toSignUp: "Continue",
    unavailable: "The figures cannot be counted right now. Try again in a few minutes.",
  },
  no: {
    hiring: "Ansetter du?",
    trust: ["Gratis for jobbsøkere", "Vi kontakter deg"],
    rail: ["1 Lønn", "2 Jobber", "3 Registrering", "4 Profil"],
    back: "Tilbake",
    next: ["Se mine jobber", "Fortsett"],
    foot: "Offisielle tall: norsk lov og Statistisk sentralbyrå.",
    introHead: (trade) => (trade ? [`Hva tjener en ${trade.toLowerCase()}`, "i Norge?"] : ["Hva blir lønnen din", "i Norge?"]),
    introSub: (n) => `${n === 4 ? "Fire" : "Seks"} korte svar. Tallet ditt til slutt.`,
    seeMySalary: "Se lønnen min",
    eyebrow: "HVA BLIR LØNNEN DIN I NORGE?",
    questions: {
      field: "Hvor jobber du?",
      trade: "Hva er yrket ditt?",
      exp: "Hvor lenge i yrket?",
      cert: "Har du fagbrev?",
      eng: "Hvor god er engelsken din?",
      nor: "Hvor god er norsken din?",
    },
    togo: (n) => `${n} ${n === 1 ? "SVAR" : "SVAR"} TIL TALLET DITT`,
    slipTitle: "LØNNSANSLAG",
    yourTrade: "DITT YRKE",
    unitLegal: "MINSTELØNN ETTER LOV, PER TIME",
    unitTypical: "TYPISK, PER TIME",
    typicalMonth: "Typisk måned",
    notCounted: "ikke beregnet ennå",
    ownTools: "Eget verktøy, i måneden",
    travelDay: "Reise, per dag",
    netMonth: "Netto i måneden",
    netIndividual: "fastsettes individuelt",
    netBasis: (legal, week, taxPct) => `${legal ? "Ved minstelønn" : "Ved midten i yrket"}, ${week} timer i uken, etter ${taxPct} % skatt.`,
    netIndividualBasis: "Over årsgrensen for PAYE-ordningen fastsettes skatten individuelt.",
    monthSource: (year) => `Typisk måned: den midterste halvdelen av heltidslønn før skatt, Statistisk sentralbyrå ${year}.`,
    homeLabel: "LØNNEN DIN NÅ?",
    homeUnit: "PER MÅNED, ETTER SKATT",
    homePlaceholder: "Skriv den her",
    currency: "Valuta",
    zero: "Fra null er alt et lønnshopp.",
    middle: "Midten i yrket gir",
    close: "Nær lønnen din nå",
    openJobs: (n) => `${n} ${n === 1 ? "ledig jobb" : "ledige jobber"} i dette yrket på listen vår i dag`,
    resultHead: ["Lønnen din", "i Norge."],
    change: "Endre",
    noLanguage: ["Arbeidsgiverne våre ber om engelsk eller norsk.", "Kom tilbake når du følger enkle instruksjoner på ett av dem."],
    skilledBox: (skilled, now) => [`Satsen for fagarbeider er ${skilled} kr i timen.`, `Den gjelder når fagbrevet ditt er et fagbrev i Norge. Til da gir loven ${now}.`],
    buildingBox: (now, skilled) => ["Fagbrevet ditt teller når Norge godkjenner det.", `Til da gir loven ${now} kr i timen. Med godkjenning gir den ${skilled}.`],
    howTitle: "Slik er det regnet ut",
    howSub: ({ add, work }) => `Overtid, ${add ? "reise og verktøy, " : ""}hva som endrer lønnen${work ? ", arbeidet" : ""}, kilder.`,
    officialFigures: "Offisielle tall: norsk lov og Statistisk sentralbyrå.",
    again: "Prøv et annet yrke",
    close_: "Lukk",
    sections: {
      ot: "Arbeidstid og overtid",
      add: "Reise og verktøy",
      mv: "Hva som endrer lønnen",
      work: (trade) => `Hva en ${trade.toLowerCase()} gjør`,
      src: "Kilder",
    },
    overtimeLeast: (v) => `En overtidstime for deg: minst ${v} kr`,
    overtimeBuilding: (a, b) => `En overtidstime for deg: ${a} kr ved 50 %, ${b} kr ved 100 %`,
    agreementBound: "AGREEMENT: gjelder i bedrifter bundet av Fellesoverenskomsten for byggfag.",
    zoneLabel: "Fra der du bor til byggeplassen",
    drive: { own: "Jeg kjører", employer: "Arbeidsgiver kjører" },
    travelAdds: (v) => `Gir ${v} kr per dag`,
    travelNone: "Under 7,5 km gis det ingenting",
    toolsQ: "Tar du med eget håndverktøy?",
    yes: "Ja",
    no: "Nei",
    toolsAdds: (v) => `Gir omtrent ${v} kr i måneden`,
    toolsRate: (v) => `${v} kr for hver arbeidet time når du gjør det`,
    certStep: (v) => `Fagbrev, norsk eller godkjent i Norge: +${v} kr i timen`,
    yearStep: (v) => `Ett år i bransjen: +${v} kr i timen`,
    tierLine: (label, v) => `${label}: ${v} kr i timen`,
    supplementLine: (label, v) => `${label}: +${v} kr i timen`,
    leadOther: "Å lede et lag: avtales med arbeidsgiver",
    language: "Språk: ingen sats avhenger av det, flere jobber åpner seg med det",
    curriculum: "Fra den norske læreplanen for faget.",
    srcRates: (date) => `Valutakurser: Norges Bank, ${date}`,
    srcMonth: (week, hours) => `En måned: ${week} timer i uken, 52 uker, 12 måneder = ${hours} timer`,
    srcSkilled: "Fagarbeider: norsk fagbrev, eller et utenlandsk som er godkjent i Norge",
    srcTypicalHour: (hours) => `Per time: midten av måneden delt på ${hours} timer`,
    srcAgreement: "i bedrifter bundet av den",
    readyHead: ["Kom på", "Ready-listen."],
    jobsCount: () => "ledige jobber i dette yrket på listen vår i dag",
    noJobs: () => "Det er ingen ledig jobb i dette yrket på listen vår akkurat nå.",
    newsletter: "Få nye jobber på e-post",
    readyCard: ["READY-LISTEN", "ArbeidMatch kan presentere deg for arbeidsgiveren, med erfaringen og fagbrevene dine kontrollert"],
    openNow: "Ledig nå",
    readyTag: "READY",
    toSignUp: "Fortsett",
    unavailable: "Tallene kan ikke beregnes akkurat nå. Prøv igjen om noen minutter.",
  },
};
