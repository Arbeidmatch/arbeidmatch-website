/**
 * ORDER 689: the words of the job list's filters, sort and buttons, in each
 * language of the page. The labels are the approved mockup's; Norwegian and
 * Romanian say the same.
 */
import type { MarketLang } from "./i18n";
import type { PayUnit, SortKey } from "./filters";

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
  sortBy: { new: "Newest first", apply: "Closing soonest", pos: "Most positions" },
  sortShort: { new: "Sort: Newest", apply: "Sort: Closing", pos: "Sort: Positions" },
  email: "Get new jobs by e-mail",
  searchWord: "Trade or word, for example welder",
  searchWordLabel: "Trade or word",
  searchWhere: "City or county",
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
  sortBy: { new: "Nyeste først", apply: "Frist snarest", pos: "Flest stillinger" },
  sortShort: { new: "Sorter: Nyeste", apply: "Sorter: Frist", pos: "Sorter: Stillinger" },
  email: "Få nye jobber på e-post",
  searchWord: "Fag eller ord, for eksempel sveiser",
  searchWordLabel: "Fag eller ord",
  searchWhere: "By eller fylke",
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
  sortBy: { new: "Cele mai noi", apply: "Termenul cel mai apropiat", pos: "Cele mai multe posturi" },
  sortShort: { new: "Sortare: Noi", apply: "Sortare: Termen", pos: "Sortare: Posturi" },
  email: "Primește joburile noi pe e-mail",
  searchWord: "Meserie sau cuvânt, de exemplu sudor",
  searchWordLabel: "Meserie sau cuvânt",
  searchWhere: "Oraș sau județ",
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
};

export const FILTER_TEXTS: Record<MarketLang, FilterTexts> = { en: EN, no: NO, ro: RO };

/** A sum with the language's own grouping ("703 779"). */
export function formatNok(n: number, lang: MarketLang): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, lang === "en" ? "," : " ");
}
