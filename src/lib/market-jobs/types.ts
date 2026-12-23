/**
 * Jobs from the Norwegian market, as RecOS serves them to this site (ORDER 514).
 *
 * A copy of the ATS's own shapes (GET /api/public/market-jobs and
 * /api/public/market-jobs/{id}). This site deploys separately, so the copy is
 * deliberate: the ATS is the one that decides what a card says, this side only
 * draws it.
 */

export type MarketSiteCard = {
  id: string;
  kind: "market";
  state: "open" | "closed";
  privateTest: boolean;
  trade: { key: string; en: string; no: string };
  title: string;
  /** ORDER 660: the position as the employer named it, shown under the trade word. Absent from an ATS that predates it. */
  advertTitle?: string | null;
  place: string | null;
  zone: string | null;
  employer: "local employer";
  pay: string | null;
  /** ORDER 660: the advert states no pay; the headline says it is agreed with the employer, never a figure. */
  payAgreed?: boolean;
  /**
   * Rule 2 as ORDER 660 reads it: no pay in the advert and the advert names a
   * trade with a legal minimum. The figure is shown only in the small sentence,
   * and only when sector is present (an ATS that predates ORDER 660 sends none).
   */
  payFloor?: StartingPay | null;
  /** The employer's benefits as the advert states them (Norwegian). */
  perks: string[];
  /** ORDER 688: the same benefits in English; null or absent shows `perks` (ORDER 696: also on a job that asks for Norwegian, until its English is stored). */
  perksEn?: string[] | null;
  /** ORDER 688: the same benefits in Romanian; null or absent falls back to English, then to `perks`. */
  perksRo?: string[] | null;
  /** ORDER 688: how many benefits the advert has in total; absent counts `perks`. */
  perksTotal?: number;
  englishWorks: boolean;
  /** ORDER 617: the advert itself says Norwegian is required. Absent from an ATS that predates it. */
  norwegianRequired?: boolean;
  experienceInsteadOfCertificate: boolean;
  newToday: boolean;
  positions: number;
  /** English text: a date ("5 January 2027") or "As soon as possible, applications are reviewed as they come". */
  applyBy: string | null;
  /** ORDER 688: the deadline as yyyy-mm-dd, so each language writes its own date; null when none or rolling. */
  applyByDate?: string | null;
  postedAt: string | null;
  recruitmentOnly: boolean;
  /** ORDER 689, the list's filters (absent from an ATS that predates it): the county's name. */
  county?: string | null;
  /** ORDER 689: the stated pay as numbers in its unit; null when the advert states no sum. */
  payMin?: number | null;
  payMax?: number | null;
  payUnit?: "hour" | "month" | "year" | null;
  /** ORDER 689: the kind and extent of the employment as the advert states them. */
  employmentKind?: "permanent" | "temporary" | "seasonal" | null;
  employmentExtent?: "full_time" | "part_time" | null;
  /**
   * ORDER 1284, sent by RecOS once ORDER 1277 lands; absent before, and then the
   * job matches none of these options: the advert's own engagement word (Fast,
   * Vikariat, Engasjement, Prosjekt, Sesong, Feriejobb, Laerling, Annet), the
   * experience level it asks for, and the qualifications the advert reader found.
   */
  engagement?: string | null;
  experienceLevel?: string | null;
  qualifications?: { tradeCertificate?: boolean; drivingLicence?: boolean; safetyCourses?: boolean } | null;
  /** ORDER 1284: the point of the advert's town (place file, on the server); null when the town is not in it. */
  geo?: [number, number] | null;
  /** ORDER 689: the advert says something about housing. */
  housingMentioned?: boolean;
  /** ORDER 689: the deadline is "as soon as possible". */
  applyAsap?: boolean;
  /** ORDER 689: the advert's words the search reads, lower case, each once. */
  words?: string;
  /** ORDER 693: the advert says housing is provided; the list's one highlighted fact. Absent from an ATS that predates it. */
  housingProvided?: boolean;
  /** ORDER 693: counted views, hearts and shares (one visitor once a day). Absent from an ATS that predates it: then no count is shown. */
  views?: number;
  hearts?: number;
  shares?: number;
  /** ORDER 693: the job's photo and the point its crop keeps in frame, in percent; null or absent draws the trade icon. */
  photo?: JobPhoto | null;
};

/** ORDER 693: a photo and its focus point (0-100 from the left and from the top). */
export type JobPhoto = { url: string; focusX: number; focusY: number };

/** rate and validFrom feed Check my pay; absent from an ATS that predates it. */
export type StartingPay = { label: string; level: string; rate?: number; validFrom?: string; sector?: string; source: { text: string; url: string } };

export type MarketSiteDetail = MarketSiteCard & {
  requirements: string[];
  tasks: string[];
  gives: string[];
  /** ORDER 660: the advert's running text, paragraph by paragraph, under its heading (Norwegian). Absent from an ATS that predates it. */
  prose?: AdvertProse;
  /** ORDER 660: kind of employment in English ("Permanent"); null when the advert states none. ORDER 688: the extent stays in `hours`. */
  employment?: string | null;
  /** The extent ("Full time", "Full time, daytime, 37.5 hours a week"). */
  hours: string;
  housing: { text: string; usual: string | null };
  travelToWork: string;
  travelToNorway: { text: string; usual: string | null };
  start: string;
  checkSourceUrl: string | null;
  /**
   * ORDER 619: where "Sok direkte hos arbeidsgiveren" goes: the employer's own
   * application page, else the advert itself. Null on a closed page; absent from
   * an ATS that predates it.
   */
  applyUrl?: string | null;
  /**
   * ORDER 688: the language the employer wrote the advert in. Absent from an ATS
   * that predates it, read as Norwegian. For "en" and "other" the base fields
   * above already hold the English.
   */
  advertLanguage?: "no" | "en" | "other";
  /**
   * The advert's own words in English, translated once when the job was read
   * (ORDER 600). requirements, tasks and gives above are the version a Norwegian
   * page shows. Null on a job that asks for Norwegian (ORDER 688).
   */
  english?: AdvertWords | null;
  /** ORDER 659: the same lists in Romanian, written about the employer in the third person. Null or absent: English is shown. */
  romanian?: AdvertWords | null;
  /** Check if I fit: one yes-or-no question per requirement. Absent from an ATS that predates it. */
  fit?: FitQuestion[];
  /** The same check asked from the advert's English, when the two lists do not line up question by question. */
  fitEn?: FitQuestion[] | null;
  /** Check my pay: the trade's legal minimum, also when the advert names pay. Absent from an ATS that predates it. */
  legalMinimum?: StartingPay | null;
  /**
   * ORDER 694: what the trade typically earns, monthly before tax, full time
   * (Statistics Norway table 11418). Only for a trade whose occupation the owner
   * approved; null or absent draws no "What is typical?" question.
   */
  typical?: TypicalPay | null;
  /** Where the job is: the municipality's point; null or absent draws no map. */
  map?: MapPoint | null;
  similar: MarketSiteCard[];
};

/** ORDER 694: plural names the trade's sentence uses ("carpenters", "tømrere"). */
export type TypicalPay = { median: number; lower: number; upper: number; year: number; source: { text: string; url: string }; plural: { en: string; no: string } };

export type AdvertProse = { about: string[]; tasks: string[]; requirements: string[]; gives: string[] };

export type AdvertWords = { requirements: string[]; tasks: string[]; gives: string[]; prose?: AdvertProse };

export type MapPoint ={ lat: number; lon: number };

/** ok: false when RecOS did not answer; the empty list then says nothing about the jobs and must not be kept. */
export type MarketJobsList = { jobs: MarketSiteCard[]; privateTest: boolean; staff: boolean; ok: boolean };

export type MarketEventKind = "view" | "keep" | "interested" | "pass" | "send" | "recommend" | "check_source" | "report";
export type PassReason = "pay" | "place" | "trade" | "language" | "housing" | "other";
export type ReportReason = "fee" | "fraud" | "unavailable" | "wrong_info" | "below_minimum" | "discrimination" | "other";

/** ORDER 688: textEn and textRo, when RecOS sends them, are the same question in English and Romanian. */
export type FitQuestion = {
  id: string;
  text: string;
  textEn?: string | null;
  textRo?: string | null;
  addable: "certificate" | "language" | null;
  /** His rule, 11 December 2026: the language the question is shown in; the whole window (title, Yes, No, result) speaks it too. */
  lang?: "en" | "no" | "ro";
};
/** ORDER 695: "most" is at least half met (Create profile); "add" is what an ATS that predates it sends, read the same way. */
export type FitVerdict = { state: "fits" | "most" | "add" | "jobs_that_fit" | "unanswered"; met: number; total: number; toAdd: string[] };
export type FitAnswer = { verdict: FitVerdict; jobsThatFit: MarketSiteCard[] };
