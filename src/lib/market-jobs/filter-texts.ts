/**
 * ORDER 689: the words of the job list's filters, sort and buttons, in each
 * language of the page. The labels are the approved mockup's; Norwegian and
 * Romanian say the same.
 */
import type { MarketLang } from "./i18n";
import type { ApplyOption, CountryOption, EmployerOption, HoursOption, KindOption, LevelOption, PayUnit, QualOption, SortKey } from "./filters";

export type FilterTexts = {
  filters: string;
  clearAll: string;
  trade: string;
  where: string;
  whereHint: string;
  otherPlaces: string;
  language: string;
  englishWorks: string;
  norwegianRequired: string;
  qualification: string;
  experience: string;
  pay: string;
  payPer: string;
  unit: Record<PayUnit, string>;
  unitWord: Record<PayUnit, string>;
  from: string;
  to: string;
  agreedToo: string;
  employment: string;
  permanent: string;
  temporary: string;
  fullTime: string;
  housing: string;
  applyBy: string;
  hasDate: string;
  asap: string;
  positions: string;
  many: string;
  showAllTrades: string;
  showAllCounties: string;
  jobs: (n: number) => string;
  sort: string;
  sortBy: Record<SortKey, string>;
  sortShort: Record<SortKey, string>;
  email: string;
  searchWord: string;
  searchWordLabel: string;
  searchWhere: string;
  search: string;
  phoneSearch: string;
  filtersButton: (n: number) => string;
  close: string;
  showJobs: (n: number) => string;
  noMatch: string;
  payChip: (from: string | null, to: string | null, unit: PayUnit) => string;
  show: string;
  perPage: string;
  next: string;
  previous: string;
  pageOf: (page: number, pages: number) => string;
  pages: string;
  remove: (label: string) => string;
  /* ORDER 1284: the approved look B of 23.12.2026. */
  country: string;
  countryOpt: Record<CountryOption, string>;
  /** "Jobs in Norway for skilled trades"; All: "Scandinavia". */
  title: (country: CountryOption) => string;
  published: string;
  newToday: string;
  /** The place group's title in each country: County, Region, County (län). */
  placeTitle: Record<CountryOption, string>;
  showAllPlaces: Record<CountryOption, string>;
  distance: string;
  onlyCity: string;
  withinKm: (km: number) => string;
  /** Under the distance when no city is chosen. */
  distanceNeedsCity: string;
  employer: string;
  employerOpt: Record<EmployerOption, string>;
  kindOpt: Record<KindOption, string>;
  hours: string;
  hoursOpt: Record<HoursOption, string>;
  level: string;
  levelOpt: Record<LevelOption, string>;
  qualOpt: Record<QualOption, string>;
  deadline: string;
  applyOpt: Record<ApplyOption, string>;
  housingGroup: string;
  housingOffered: string;
  city: string;
  tradeExample: string;
  popular: string;
  sponsored: string;
  promotedBy: string;
  comingTitle: (country: string) => string;
  comingText: (country: string) => string;
  chooseAlerts: string;
  alertsTitle: string;
  alertsText: string;
  allJobs: string;
  results: (n: number) => string;
  seeJob: string;
  deadlineWord: string;
  norwegianWord: string;
};

const EN: FilterTexts = {
  filters: "Filters",
  clearAll: "Clear all",
  trade: "Trade",
  where: "Where",
  whereHint: "County, then the towns that have jobs.",
  otherPlaces: "Other places",
  language: "Language",
  englishWorks: "English works",
  norwegianRequired: "Norwegian required",
  qualification: "Qualification",
  experience: "Experience counts instead of a trade certificate",
  pay: "Pay",
  payPer: "Pay per",
  unit: { hour: "Per hour", month: "Per month", year: "Per year" },
  unitWord: { hour: "per hour", month: "per month", year: "per year" },
  from: "From, NOK",
  to: "To, NOK",
  agreedToo: "Also show jobs where pay is agreed with the employer",
  employment: "Employment",
  permanent: "Permanent",
  temporary: "Temporary",
  fullTime: "Full time",
  housing: "Housing mentioned",
  applyBy: "Apply by",
  hasDate: "Has a closing date",
  asap: "As soon as possible",
  positions: "Positions",
  many: "More than one position",
  showAllTrades: "Show all trades",
  showAllCounties: "Show all counties",
  jobs: (n) => `${n} ${n === 1 ? "job" : "jobs"}`,
  sort: "Sort",
  sortBy: { rec: "Recommended", new: "Newest first", apply: "Closing soonest", pos: "Most positions" },
  sortShort: { rec: "Sort: Recommended", new: "Sort: Newest", apply: "Sort: Closing", pos: "Sort: Positions" },
  email: "Get new jobs by e-mail",
  searchWord: "Trade or word, for example welder",
  searchWordLabel: "Trade or word",
  searchWhere: "City",
  search: "Search",
  phoneSearch: "Trade, word or city",
  filtersButton: (n) => (n > 0 ? `Filters · ${n}` : "Filters"),
  close: "Close",
  showJobs: (n) => `Show ${n} ${n === 1 ? "job" : "jobs"}`,
  noMatch: "No job matches these filters. Remove one, or press Clear all.",
  payChip: (from, to, unit) => ["Pay", from ? `from ${from}` : "", to ? `to ${to}` : "", "NOK", EN.unitWord[unit]].filter(Boolean).join(" "),
  show: "Show",
  perPage: "per page",
  next: "Next",
  previous: "Previous",
  pageOf: (page, pages) => `Page ${page} of ${pages}`,
  pages: "Pages",
  remove: (label) => `Remove ${label}`,
  country: "Country",
  countryOpt: { all: "All countries", norway: "Norway", denmark: "Denmark", sweden: "Sweden" },
  title: (c) => `Jobs in ${c === "all" ? "Scandinavia" : EN.countryOpt[c]} for skilled trades`,
  published: "Published",
  newToday: "New today",
  placeTitle: { all: "County", norway: "County", denmark: "Region", sweden: "County (län)" },
  showAllPlaces: { all: "Show all counties", norway: "Show all counties", denmark: "Show all regions", sweden: "Show all counties" },
  distance: "Distance from the city",
  onlyCity: "Only the city",
  withinKm: (km) => `Within ${km} km`,
  distanceNeedsCity: "Type a city in the search first.",
  employer: "Employer",
  employerOpt: { arbeidmatch: "Employed by ArbeidMatch", partner: "Employed by our network partner", local: "Local employer" },
  kindOpt: { permanent: "Permanent", temporary: "Temporary", project: "Project", seasonal: "Seasonal", apprentice: "Apprentice" },
  hours: "Full or part time",
  hoursOpt: { full: "Full time", part: "Part time" },
  level: "Experience",
  levelOpt: { none: "No experience needed", some: "Some experience", experienced: "Experienced", lead: "Foreman or team lead" },
  qualOpt: { fagbrev: "Trade certificate (fagbrev)", experience: "Experience counts instead of a trade certificate", licence: "Driving licence", hms: "Safety courses (HMS)" },
  deadline: "Application deadline",
  applyOpt: { "3d": "Closes within 3 days", "7d": "Closes within a week", asap: "Apply as soon as possible", date: "Has a closing date" },
  housingGroup: "Housing",
  housingOffered: "Housing offered",
  city: "City",
  tradeExample: "Trade, e.g. welder",
  popular: "Popular:",
  sponsored: "Sponsored",
  promotedBy: "Promoted by employers",
  comingTitle: (c) => `Jobs in ${c} are coming`,
  comingText: (c) => `Be the first to hear: we send one e-mail when a job in your trade opens in ${c}.`,
  chooseAlerts: "Choose your job alerts",
  alertsTitle: "New jobs by e-mail",
  alertsText: "We send one e-mail when a job in your trade opens.",
  allJobs: "All jobs",
  results: (n) => `${n} ${n === 1 ? "result" : "results"} · salary as written in each advert`,
  seeJob: "See the job",
  deadlineWord: "Deadline",
  norwegianWord: "Norwegian",
};

const NO: FilterTexts = {
  filters: "Filtre",
  clearAll: "Fjern alle",
  trade: "Fag",
  where: "Hvor",
  whereHint: "Fylke, så stedene som har jobber.",
  otherPlaces: "Andre steder",
  language: "Språk",
  englishWorks: "Engelsk går fint",
  norwegianRequired: "Norsk kreves",
  qualification: "Kvalifikasjon",
  experience: "Erfaring teller i stedet for fagbrev",
  pay: "Lønn",
  payPer: "Lønn per",
  unit: { hour: "Per time", month: "Per måned", year: "Per år" },
  unitWord: { hour: "per time", month: "per måned", year: "per år" },
  from: "Fra, NOK",
  to: "Til, NOK",
  agreedToo: "Vis også jobber der lønn avtales med arbeidsgiveren",
  employment: "Ansettelse",
  permanent: "Fast",
  temporary: "Midlertidig",
  fullTime: "Heltid",
  housing: "Bolig nevnt",
  applyBy: "Søknadsfrist",
  hasDate: "Har en søknadsfrist",
  asap: "Snarest",
  positions: "Stillinger",
  many: "Mer enn én stilling",
  showAllTrades: "Vis alle fag",
  showAllCounties: "Vis alle fylker",
  jobs: (n) => `${n} ${n === 1 ? "jobb" : "jobber"}`,
  sort: "Sorter",
  sortBy: { rec: "Anbefalt", new: "Nyeste først", apply: "Frist snarest", pos: "Flest stillinger" },
  sortShort: { rec: "Sorter: Anbefalt", new: "Sorter: Nyeste", apply: "Sorter: Frist", pos: "Sorter: Stillinger" },
  email: "Få nye jobber på e-post",
  searchWord: "Fag eller ord, for eksempel sveiser",
  searchWordLabel: "Fag eller ord",
  searchWhere: "By",
  search: "Søk",
  phoneSearch: "Fag, ord eller by",
  filtersButton: (n) => (n > 0 ? `Filtre · ${n}` : "Filtre"),
  close: "Lukk",
  showJobs: (n) => `Vis ${n} ${n === 1 ? "jobb" : "jobber"}`,
  noMatch: "Ingen jobb passer disse filtrene. Fjern ett, eller trykk Fjern alle.",
  payChip: (from, to, unit) => ["Lønn", from ? `fra ${from}` : "", to ? `til ${to}` : "", "NOK", NO.unitWord[unit]].filter(Boolean).join(" "),
  show: "Vis",
  perPage: "per side",
  next: "Neste",
  previous: "Forrige",
  pageOf: (page, pages) => `Side ${page} av ${pages}`,
  pages: "Sider",
  remove: (label) => `Fjern ${label}`,
  country: "Land",
  countryOpt: { all: "Alle land", norway: "Norge", denmark: "Danmark", sweden: "Sverige" },
  title: (c) => `Jobber i ${c === "all" ? "Skandinavia" : NO.countryOpt[c]} for fagarbeidere`,
  published: "Publisert",
  newToday: "Ny i dag",
  placeTitle: { all: "Fylke", norway: "Fylke", denmark: "Region", sweden: "Län" },
  showAllPlaces: { all: "Vis alle fylker", norway: "Vis alle fylker", denmark: "Vis alle regioner", sweden: "Vis alle län" },
  distance: "Avstand fra byen",
  onlyCity: "Bare byen",
  withinKm: (km) => `Innen ${km} km`,
  distanceNeedsCity: "Skriv en by i søket først.",
  employer: "Arbeidsgiver",
  employerOpt: { arbeidmatch: "Ansatt hos ArbeidMatch", partner: "Ansatt hos vår nettverkspartner", local: "Lokal arbeidsgiver" },
  kindOpt: { permanent: "Fast", temporary: "Midlertidig", project: "Prosjekt", seasonal: "Sesong", apprentice: "Lærling" },
  hours: "Heltid eller deltid",
  hoursOpt: { full: "Heltid", part: "Deltid" },
  level: "Erfaring",
  levelOpt: { none: "Ingen erfaring", some: "Noe erfaring", experienced: "Erfaren", lead: "Formann eller arbeidsleder" },
  qualOpt: { fagbrev: "Fagbrev", experience: "Erfaring teller i stedet for fagbrev", licence: "Førerkort", hms: "HMS-kurs" },
  deadline: "Søknadsfrist",
  applyOpt: { "3d": "Frist innen 3 dager", "7d": "Frist innen en uke", asap: "Søk snarest", date: "Har en søknadsfrist" },
  housingGroup: "Bolig",
  housingOffered: "Bolig tilbys",
  city: "By",
  tradeExample: "Fag, for eksempel sveiser",
  popular: "Populært:",
  sponsored: "Sponset",
  promotedBy: "Fremhevet av arbeidsgivere",
  comingTitle: (c) => `Jobber i ${c} kommer`,
  comingText: (c) => `Bli den første som får vite det: vi sender én e-post når en jobb i ditt fag åpner i ${c}.`,
  chooseAlerts: "Velg jobbvarsler",
  alertsTitle: "Nye jobber på e-post",
  alertsText: "Vi sender én e-post når en jobb i ditt fag åpner.",
  allJobs: "Alle jobber",
  results: (n) => `${n} treff · lønn slik den står i hver annonse`,
  seeJob: "Se jobben",
  deadlineWord: "Frist",
  norwegianWord: "Norsk",
};

const RO: FilterTexts = {
  filters: "Filtre",
  clearAll: "Șterge tot",
  trade: "Meserie",
  where: "Unde",
  whereHint: "Județul, apoi orașele care au joburi.",
  otherPlaces: "Alte locuri",
  language: "Limbă",
  englishWorks: "Merge cu engleză",
  norwegianRequired: "Se cere norvegiană",
  qualification: "Calificare",
  experience: "Experiența ține loc de certificatul de meserie",
  pay: "Plată",
  payPer: "Plată pe",
  unit: { hour: "Pe oră", month: "Pe lună", year: "Pe an" },
  unitWord: { hour: "pe oră", month: "pe lună", year: "pe an" },
  from: "De la, NOK",
  to: "Până la, NOK",
  agreedToo: "Arată și joburile la care plata se stabilește cu angajatorul",
  employment: "Angajare",
  permanent: "Permanent",
  temporary: "Temporar",
  fullTime: "Normă întreagă",
  housing: "Cazare menționată",
  applyBy: "Termen",
  hasDate: "Are un termen",
  asap: "Cât mai curând",
  positions: "Posturi",
  many: "Mai mult de un post",
  showAllTrades: "Arată toate meseriile",
  showAllCounties: "Arată toate județele",
  jobs: (n) => `${n} ${n === 1 ? "job" : "joburi"}`,
  sort: "Sortare",
  sortBy: { rec: "Recomandate", new: "Cele mai noi", apply: "Termenul cel mai apropiat", pos: "Cele mai multe posturi" },
  sortShort: { rec: "Sortare: Recomandate", new: "Sortare: Noi", apply: "Sortare: Termen", pos: "Sortare: Posturi" },
  email: "Primește joburile noi pe e-mail",
  searchWord: "Meserie sau cuvânt, de exemplu sudor",
  searchWordLabel: "Meserie sau cuvânt",
  searchWhere: "Oraș",
  search: "Caută",
  phoneSearch: "Meserie, cuvânt sau oraș",
  filtersButton: (n) => (n > 0 ? `Filtre · ${n}` : "Filtre"),
  close: "Închide",
  showJobs: (n) => `Arată ${n} ${n === 1 ? "job" : "joburi"}`,
  noMatch: "Niciun job nu se potrivește acestor filtre. Scoate unul sau apasă Șterge tot.",
  payChip: (from, to, unit) => ["Plată", from ? `de la ${from}` : "", to ? `până la ${to}` : "", "NOK", RO.unitWord[unit]].filter(Boolean).join(" "),
  show: "Arată",
  perPage: "pe pagină",
  next: "Următoarea",
  previous: "Anterioara",
  pageOf: (page, pages) => `Pagina ${page} din ${pages}`,
  pages: "Pagini",
  remove: (label) => `Scoate ${label}`,
  country: "Țara",
  countryOpt: { all: "Toate țările", norway: "Norvegia", denmark: "Danemarca", sweden: "Suedia" },
  title: (c) => `Joburi în ${c === "all" ? "Scandinavia" : RO.countryOpt[c]} pentru meseriași`,
  published: "Publicat",
  newToday: "Nou azi",
  placeTitle: { all: "Județ", norway: "Județ (fylke)", denmark: "Regiune", sweden: "Județ (län)" },
  showAllPlaces: { all: "Arată toate județele", norway: "Arată toate județele", denmark: "Arată toate regiunile", sweden: "Arată toate județele" },
  distance: "Distanța de oraș",
  onlyCity: "Doar orașul",
  withinKm: (km) => `Până la ${km} km`,
  distanceNeedsCity: "Scrie întâi un oraș în căutare.",
  employer: "Angajator",
  employerOpt: { arbeidmatch: "Angajat de ArbeidMatch", partner: "Angajat de partenerul nostru din rețea", local: "Angajator local" },
  kindOpt: { permanent: "Permanent", temporary: "Temporar", project: "Proiect", seasonal: "Sezonier", apprentice: "Ucenic" },
  hours: "Normă întreagă sau parțială",
  hoursOpt: { full: "Normă întreagă", part: "Normă parțială" },
  level: "Experiență",
  levelOpt: { none: "Fără experiență", some: "Puțină experiență", experienced: "Cu experiență", lead: "Șef de echipă" },
  qualOpt: { fagbrev: "Certificat de meserie (fagbrev)", experience: "Experiența ține loc de certificatul de meserie", licence: "Permis de conducere", hms: "Cursuri de siguranță (HMS)" },
  deadline: "Termen de aplicare",
  applyOpt: { "3d": "Se închide în 3 zile", "7d": "Se închide într-o săptămână", asap: "Aplică cât mai curând", date: "Are un termen" },
  housingGroup: "Cazare",
  housingOffered: "Cazare oferită",
  city: "Oraș",
  tradeExample: "Meserie, de exemplu sudor",
  popular: "Populare:",
  sponsored: "Sponsorizat",
  promotedBy: "Promovate de angajatori",
  comingTitle: (c) => `Joburile în ${c} vin în curând`,
  comingText: (c) => `Află primul: trimitem un e-mail când se deschide un job în meseria ta în ${c}.`,
  chooseAlerts: "Alege alertele de joburi",
  alertsTitle: "Joburi noi pe e-mail",
  alertsText: "Trimitem un e-mail când se deschide un job în meseria ta.",
  allJobs: "Toate joburile",
  results: (n) => `${n} ${n === 1 ? "rezultat" : "rezultate"} · salariul așa cum e scris în fiecare anunț`,
  seeJob: "Vezi jobul",
  deadlineWord: "Termen",
  norwegianWord: "În norvegiană",
};

export const FILTER_TEXTS: Record<MarketLang, FilterTexts> = { en: EN, no: NO, ro: RO };

/** A sum with the language's own grouping ("703 779"). */
export function formatNok(n: number, lang: MarketLang): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, lang === "en" ? "," : " ");
}
