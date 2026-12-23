import "server-only";

import type { GlimtMeta } from "@/lib/glimt/rules";

/**
 * The open jobs, read from the ATS rather than kept a second time here.
 *
 * The board, the apply flow, the attribution and the consent all live in the
 * ATS and took two evenings to make work. Copying the listing's data model into
 * this repo would mean two places to publish a job and two places for it to go
 * wrong, so this asks the ATS the same question a visitor's browser would.
 *
 * `/api/public/jobs` is public and rate limited, and it already resolves the
 * town through the ATS's own rule - the board's Place field is often our office
 * address rather than the site, and this must never be the surface that
 * reintroduces that.
 */

const ATS_PUBLIC_BASE_URL =
  process.env.ATS_PUBLIC_BASE_URL?.trim() ||
  process.env.ATS_BASE_URL?.trim() ||
  process.env.NEXT_PUBLIC_ATS_URL?.trim() ||
  "https://ats.arbeidmatch.no";

export function atsBaseUrl(): string {
  return ATS_PUBLIC_BASE_URL.replace(/\/$/, "");
}

/**
 * How long a job read is reused, and how a change gets through sooner.
 *
 * HIS QUESTION, 3 September 2026: "vezi daca sunt legate joburile de pe pagina
 * sa se actualizeze imediat cand schimb ceva in ele din spate? fara sa fie
 * ridicate in vercel ci sa fie conectate repede ca modificarile sa fie vizibile
 * imediat cum le salvez."
 *
 * No deploy was ever needed: the pages are rendered per request. What stood in
 * the way was this window, which was five minutes, so a title corrected in the
 * ATS took up to five minutes to show. Fifteen seconds is short enough that
 * saving and refreshing behaves the way he expects, and long enough that a
 * crawler walking twenty pages still makes one call rather than twenty.
 *
 * The tags are the exact answer on top of the approximate one. The ATS calls
 * `/api/revalidate` here when a public job is saved, that drops these two tags,
 * and the very next view is the new one with no waiting at all. The window is
 * what covers a call that never arrives.
 */
export const JOB_CACHE_SECONDS = 15;
export const BOARD_TAG = "jobs-board";
export const jobTag = (slug: string) => `job:${slug}`;

export type PublicJob = {
  id: string;
  title: string;
  category: string | null;
  location: string | null;
  country: string | null;
  hourly_rate_offer: number | null;
  salary_fixed: string | null;
  salary_range_min: string | null;
  salary_range_max: string | null;
  salary_mode: string | null;
  /** "hour" on most; the unit of the stated pay (ORDER 1066). */
  salary_period?: string | null;
  accommodation_provided: boolean | null;
  /**
   * The wording, decided by the ATS rather than here.
   *
   * HIS CORRECTION, 8 September 2026: free accommodation means free, help
   * with accommodation means the worker pays - and neither sentence may say
   * that we are the ones helping, because usually it is the employer. This
   * site was printing "Help with accommodation" off the boolean above, so a
   * job offering free accommodation told the candidate they would pay for it.
   *
   * One advert is drawn by the board, the detail page, the card image and the
   * JSON-LD. Four copies of a sentence are four chances to disagree, so the
   * sentence arrives already written.
   */
  accommodation?: { kind: "none" | "free" | "help"; label: string; labelNo: string; costNok: number | null } | null;
  travel?: { kind: "none" | "covered" | "allowance"; label: string; labelNo: string; allowanceNok: number | null } | null;
  hours_per_week?: number | null;
  probation_period_weeks?: number | null;
  notice_period_weeks?: number | null;
  /** The facts that differ between two jobs, which is what a card has room for. */
  rotation: string | null;
  shift_type: string | null;
  required_driver_licenses: string[] | null;
  public_applies: number | null;
  public_views: number | null;
  public_likes: number | null;
  /** ORDER 57: shares and saves, counted in the ATS. */
  public_shares?: number | null;
  public_saves?: number | null;
  public_slug: string | null;
  public_show_company: boolean | null;
  project?: { name?: string | null; company?: { name?: string } | { name?: string }[] | null } | null;
  external_image_url: string | null;
  /**
   * The address the advert was imported from, when it was imported at all.
   *
   * Read for one thing only, since REPAIR R20 of 4 October 2026: the posting
   * number at the end of it is what every comment we have ever published
   * carries, and `/j/<number>` resolves it to this job's own advert here. It is
   * never shown to anybody and never linked.
   */
  external_url?: string | null;
  published_at: string | null;
  created_at: string | null;

  /**
   * Added by the ATS on 2 September 2026, so the front page does not have to
   * work any of it out a second time. Optional, because this site deploys
   * separately: a build that goes out before the ATS one must not blank the
   * page, it must fall back.
   */
  /** AM-J-2026-4E631. The tail of the slug, which both sides can quote. */
  reference?: string | null;
  /** One of four: construction, automotive, industry, electrical. */
  industry?: Industry | null;
  /** Our own address, and the photograph behind it carries our mark. */
  image_url?: string | null;
  /**
   * The same picture, 1200x630, as a stored file whose address answers with a
   * length (ORDER 1066): the job page's sharing picture. Absent on an older answer.
   */
  image_wide_url?: string | null;
  /**
   * "card" when the picture behind image_url is the drawn card: a finished
   * picture with the job's title and place written on it, made for a Facebook
   * post. A page never crops it under its own title; it draws no photo instead.
   */
  image_kind?: "photo" | "card" | null;
  /** False when the posting has no photograph and is wearing the logo. */
  has_own_photo?: boolean | null;
  /** Who is named on the advert, resolved once in the ATS. */
  employer_label?: string | null;
  /** How the ATS resolved that label: "us", "client_named" or "client_unnamed". */
  employer_kind?: string | null;
  /** Set on the postings whose trade the law itself certifies. */
  public_requires_dsb?: boolean | null;
  /** ORDER 617: the advert says Norwegian is required (set in RecOS from the employer's advert). */
  public_requires_norwegian?: boolean | null;
  /**
   * Who employs the person: "staffing" is us, "recruitment" is the client.
   * Null and undefined both mean nobody has said, and the card then states
   * nothing rather than guessing at the one sentence that must not be wrong.
   */
  engagement?: "staffing" | "recruitment" | null;
  /**
   * ORDER 602: the title in English ("Plasterer - Trondheim") and the
   * Norwegian trade name to show beside it ("Pusser (murpuss)"), resolved in
   * the ATS. Optional for the same reason as above; without them the card
   * shows the title as it is.
   */
  title_en?: string | null;
  trade_no?: string | null;
  /** A firm advert from JobbOS opens at its own page (/jobb/<slug>), not /stilling/. */
  href?: string | null;

  /**
   * ORDER 1284: the facts the /jobs filters read. ORDER 1277 adds employment_type,
   * full_time, apply_asap, application_deadline and required_certificates to the
   * RecOS public list; until it lands they are absent and the job simply matches
   * none of those options.
   */
  employment_type?: string | null;
  full_time?: boolean | null;
  experience_level_required?: string | null;
  required_certificates?: string[] | string | null;
  application_deadline?: string | null;
  apply_asap?: boolean | null;
  /**
   * ORDER 1284: a firm advert's paid "Fremhevet" (featured_7d) days. RecOS does
   * not send them on 23.12.2026; until it does, the Sponsored box is never drawn.
   */
  featured_until?: string | null;
  featured_purchased_at?: string | null;
};

export type Industry = "construction" | "automotive" | "industry" | "electrical";

export type IndustryCount = { key: Industry; en: string; no: string; count: number };
export type LocationCount = { name: string; count: number };

export type PublicJobsResult = {
  /** A partial board may be shown to this visitor but must not be shared. */
  firmUnavailable?: boolean;
  jobs: PublicJob[];
  totalOpen: number;
  ok: boolean;
  /** The strip under the search. Four, always, and they add up to the board. */
  industries: IndustryCount[];
  /** The towns that actually have postings in them, biggest first. */
  locations: LocationCount[];
  /** ORDER 820: the phone view, the Glimt card placement and the trade list, from RecOS settings; absent before RecOS ships them. */
  glimt?: GlimtMeta | null;
};

/** The hourly rate as one line, or null when the posting does not state one. */
export function rateLine(job: PublicJob): string | null {
  if (typeof job.hourly_rate_offer === "number" && Number.isFinite(job.hourly_rate_offer)) {
    return `${job.hourly_rate_offer} NOK/hour`;
  }
  if (job.salary_mode === "range" && job.salary_range_min && job.salary_range_max) {
    return `${job.salary_range_min}-${job.salary_range_max} NOK/hour`;
  }
  if (job.salary_fixed) return `${job.salary_fixed} NOK/hour`;
  return null;
}

/**
 * Who employs the reader.
 *
 * CORRECTED 6 August 2026, by the owner: we are the employer on the painter work and
 * on nothing else at the moment; the rest belong to different clients. Eleven of
 * twelve open jobs sit in the ATS catch-all project "General", whose company is ours,
 * so this label printed our name on ten jobs that are somebody else's. Who signs the
 * contract is not a detail to get wrong on a public page.
 *
 * A job filed in a catch-all tells us nothing, so it is read as a client's, which is
 * what it is. Our name appears when a job sits in one of our own projects on purpose,
 * and a client is named only when they agreed to be.
 */
const CATCH_ALL_PROJECTS = new Set(["general", "default", "uncategorised", "uncategorized", "misc", "other"]);

export function jobEmployerLabel(job: PublicJob): string {
  const project = job.project;
  const raw = project?.company;
  const company = Array.isArray(raw) ? raw[0] : raw;
  const name = (company?.name ?? "").trim();
  const filedNowhere = CATCH_ALL_PROJECTS.has((project?.name ?? "").trim().toLowerCase());
  if (name && /arbeidmatch/i.test(name) && !filedNowhere) return name;
  if (name && job.public_show_company === true) return name;
  return "Client of ArbeidMatch";
}

/**
 * What this card can say that the one beside it cannot.
 *
 * HIS COMPLAINT, 6 August 2026, looking at twelve cards in a row: "se repeta si nu
 * vreau sa se repete." He was right, and it was mine: hiding the rate left a constant
 * sentence in its place, printed identically on every card, with "accommodation" said
 * twice on each of them. A line that is the same everywhere carries no information and
 * teaches the eye to skip that part of the card, including on the day it does differ.
 *
 * So the card spends that space on facts that vary. Ordered by what a tradesman
 * actually decides on, capped at three so a row of cards still lines up, and empty when
 * a posting carries none of them - a blank is honest, a filler sentence is not.
 */
/**
 * Values that mean "there is no rotation". He saw a chip that said "No" on the live page,
 * because that is literally what the field holds on several postings.
 */
const ROTATION_MEANS_NOTHING = new Set(["no", "none", "nei", "ingen", "nu", "-", "--", "n/a", "na", "false", "0"]);

export function jobFacts(job: PublicJob, now: Date = new Date()): string[] {
  const facts: string[] = [];
  const rotation = (job.rotation ?? "").trim();
  if (rotation && !ROTATION_MEANS_NOTHING.has(rotation.toLowerCase())) {
    facts.push(rotation.length > 28 ? `${rotation.slice(0, 27)}…` : rotation);
  }
  const accommodationFact = job.accommodation?.label?.trim();
  if (accommodationFact) facts.push(accommodationFact.length > 28 ? "Accommodation" : accommodationFact);
  else if (job.accommodation_provided) facts.push("Accommodation");
  const shift = (job.shift_type ?? "").trim();
  if (shift && shift.toLowerCase() !== "day") facts.push(shift);
  if (Array.isArray(job.required_driver_licenses) && job.required_driver_licenses.length > 0) {
    facts.push(`Driving licence ${job.required_driver_licenses.slice(0, 2).join(", ")}`);
  }
  const posted = job.published_at ?? job.created_at;
  if (posted) {
    const days = Math.floor((now.getTime() - Date.parse(posted)) / 86_400_000);
    if (Number.isFinite(days) && days >= 0 && days <= 7) facts.push("New this week");
  }
  // Only once it is proof: two applications discourage, and none is the worst thing a
  // card can say out loud.
  if (typeof job.public_applies === "number" && job.public_applies >= 3) {
    facts.push(`${job.public_applies} have applied`);
  }
  return facts.slice(0, 3);
}

/**
 * Where an advert opens, which is here and no longer in the ATS.
 *
 * HIS INSTRUCTION, 3 September 2026: "eu nu vreau sa expun ats ul ci websiteul
 * vreau sa fie public." This returned `ats.arbeidmatch.no/jobs/public/<slug>`,
 * so every card on the front page put the ATS address in front of a stranger,
 * and everything we had written about a job lived on a page that is now closed
 * to search and that nobody was meant to reach.
 *
 * `/stilling/` and not `/jobs/`, because `/jobs/[...facet]` already owns that
 * segment for the trade and town pages and Next cannot hold two different
 * dynamic names at one level. Norwegian for the position itself, on a Norwegian
 * site, beside pages already called bemanning-bygg-anlegg.
 */
export function jobUrl(job: PublicJob): string | null {
  if (job.href) return job.href;
  return job.public_slug ? `/stilling/${encodeURIComponent(job.public_slug)}` : null;
}

/** One advert, in full, for the page that shows it. */
export type PublicJobDetail = PublicJob & {
  /** The advert as written, plain text: its opening is the shared text when no search text was written (12 December 2026). */
  description?: string | null;
  description_html?: string | null;
  employment_type?: string | null;
  start_date_text?: string | null;
  skills_required?: string[] | null;
  required_certificates?: string[] | null;
  required_specialties?: string[] | null;
  engagement_model?: string | null;
  external_url?: string | null;
  /**
   * The job's own search title and description, written in the ATS (by a
   * person or the assistant, since 11 September 2026). Used by the page's
   * metadata when set; the page builds its own when they are not.
   */
  seo_title?: string | null;
  seo_description?: string | null;
  /**
   * What the advert asks of the reader, and whether failing it stops them.
   *
   * Prompt and required, plus `id` and `kind` so the application form can ask
   * the question rather than only print it. The expected answer stays in the
   * ATS: printing it beside the question is printing the answer key.
   */
  requirements?: Array<{ id?: string; kind?: string; prompt: string; required: boolean }> | null;
  project?:
    | { name?: string | null; project_type?: string | null; company?: { name?: string } | { name?: string }[] | null }
    | null;
};

/**
 * One advert by its slug, or null.
 *
 * Null covers both "no such advert" and "the ATS did not answer", and the page
 * treats them the same way, as a 404. A page that renders an error where the job
 * should be is worse than one that says the job is not there, because a person
 * reads the first as us having lost it.
 */
export async function fetchPublicJob(
  slug: string,
  revalidateSeconds?: number,
): Promise<PublicJobDetail | null> {
  try {
    // ?count=0: a view is counted once per device per day by the page itself (ORDER 57), not by this cached read.
    const res = await fetch(`${atsBaseUrl()}/api/public/jobs/s/${encodeURIComponent(slug)}?count=0`, {
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: revalidateSeconds ?? JOB_CACHE_SECONDS, tags: [BOARD_TAG, jobTag(slug)] },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: PublicJobDetail };
    return body.data && body.data.public_slug ? withOwnLocation(body.data) : null;
  } catch {
    return null;
  }
}

/**
 * The place a job is advertised in when nothing better is known.
 *
 * HIS RULE, 13 September 2026: "locatia pentru joburi sa fie Trondheim ca
 * referinta de baza, dar asta se va schimba din setari sau postare". The ATS
 * now fills a job saved without a place of work with the workspace's default
 * (Trondheim unless changed in its settings), and a posting's own location
 * still wins. This is only the safety net for a row that still carries the
 * office address.
 */
export const BASE_JOB_LOCATION = "Trondheim";

/**
 * The job's own place of work, or null. Never our office.
 *
 * FOUND 13 September 2026: five of the seven open adverts arrived from the ATS
 * with location "Ranheim", among them a car mechanic job in Bergen and
 * Haugesund. Ranheim is where our office is, not where anybody is hired to
 * work: a job saved without a place of work was given the office address, and
 * the advert then told a mechanic to move to a Trondheim suburb. The office
 * reads as the base location instead, Trondheim, and the job's title carries
 * the real towns where it names them.
 */
export function ownJobLocation(value: string | null | undefined): string | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  if (isOfficeAddress(trimmed)) return BASE_JOB_LOCATION;
  return trimmed;
}

function isOfficeAddress(value: string): boolean {
  const folded = value.toLowerCase();
  return /\branheim\b/.test(folded) || folded.includes("sverre svendsens");
}

/**
 * The ATS's town counts with the office folded into the base location, so the
 * strip under the search agrees with the cards: a job whose card says
 * Trondheim is counted under Trondheim, not under a town nobody sees.
 */
export function ownLocationCounts(counts: LocationCount[]): LocationCount[] {
  const tally = new Map<string, number>();
  for (const entry of counts) {
    const name = ownJobLocation(entry.name);
    if (!name) continue;
    tally.set(name, (tally.get(name) ?? 0) + (Number(entry.count) || 0));
  }
  return [...tally.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function withOwnLocation<T extends { location: string | null }>(job: T): T {
  return { ...job, location: ownJobLocation(job.location) };
}

/** The picture the ATS resolved: the employer's photograph, or the card it draws. */
export function jobImage(job: PublicJob): string {
  return jobCardImage(job);
}

/**
 * The picture a shared link of the job shows (ORDER 1066): the wide 1200x630
 * one, with its size, when the ATS names it; otherwise the card picture with
 * no size declared, as before.
 */
export function jobShareImage(job: PublicJob): { url: string; width?: number; height?: number } {
  const wide = String(job.image_wide_url ?? "").trim();
  if (/^https:\/\//i.test(wide)) return { url: wide, width: 1200, height: 630 };
  return { url: jobCardImage(job) };
}

/**
 * @param revalidateSeconds Cache the ATS answer for this long instead of asking
 * on every request. The front page passes five minutes: it is the first thing
 * every visitor sees, a board that is five minutes stale is not wrong, and a
 * round trip to the ATS in front of every visit is a round trip in front of
 * every visit. The /jobs page passes nothing and stays live.
 */
export async function fetchPublicJobs(revalidateSeconds?: number): Promise<PublicJobsResult> {
  try {
    const res = await fetch(`${atsBaseUrl()}/api/public/jobs`, {
      signal: AbortSignal.timeout(5_000),
      next: { revalidate: revalidateSeconds ?? JOB_CACHE_SECONDS, tags: [BOARD_TAG] },
    });
    if (!res.ok) return EMPTY_RESULT;
    const body = (await res.json()) as {
      data?: PublicJob[];
      meta?: { total_open_positions?: number; industries?: IndustryCount[]; locations?: LocationCount[]; glimt?: GlimtMeta };
    };
    if (!Array.isArray(body.data) || body.data.some((j) => !j || typeof j.id !== "string" || !j.id)) return EMPTY_RESULT;
    const own = body.data.filter((j) => Boolean(j.public_slug)).map(withOwnLocation);
    // Firm adverts (JobbOS) stand on the same board; the ATS's counts do not hold them.
    const firm = await firmBoardJobs();
    const jobs = firm ? [...own, ...firm] : own;
    return {
      jobs,
      ...(firm === null ? { firmUnavailable: true } : {}),
      totalOpen: (body.meta?.total_open_positions ?? own.length) + (firm?.length ?? 0),
      ok: true,
      // The ATS counts these over the whole board. When it has not shipped the
      // change yet the page works them out from what it has, which is right for
      // an unfiltered front page and wrong for nothing it currently does.
      industries: body.meta?.industries ?? industryCountsFrom(jobs),
      // The office counted as the base location, the way the cards show it (see ownJobLocation).
      locations: body.meta?.locations ? ownLocationCounts(body.meta.locations) : locationCountsFrom(jobs),
      glimt: body.meta?.glimt ?? null,
    };
  } catch {
    return EMPTY_RESULT;
  }
}


const EMPTY_RESULT: PublicJobsResult = { jobs: [], totalOpen: 0, ok: false, industries: [], locations: [] };

/**
 * The four industries, in case the ATS has not sent them.
 *
 * A copy of the rule that lives in the ATS, and it is a copy on purpose: this
 * site deploys separately, so a build that goes out first must still draw four
 * industries rather than an empty strip. The ATS's answer wins whenever it is
 * there.
 */
const INDUSTRY_LABELS: Record<Industry, { en: string; no: string }> = {
  construction: { en: "Building and civil works", no: "Bygg og anlegg" },
  automotive: { en: "Car workshops", no: "Bilverksted" },
  industry: { en: "Industry and manufacturing", no: "Industri og produksjon" },
  electrical: { en: "Electrical installation", no: "Elektro" },
};

const INDUSTRY_ORDER: Industry[] = ["construction", "automotive", "industry", "electrical"];

const FALLBACK_PATTERNS: Array<{ industry: Industry; words: RegExp }> = [
  { industry: "industry", words: /\b(factory|fabrikk|precast|prefab)\b/i },
  { industry: "electrical", words: /\b(electric\w*|elektr\w*|dsb)\b/i },
  { industry: "automotive", words: /\b(mechanic\w*|mekanik\w*|bilmekaniker|verksted|workshop|car|bil)\b/i },
  { industry: "construction", words: /\b(carpenter|t[øo]mrer|bricklayer|murer|concrete|betong|painter|maler|bygg|anlegg|construction)\b/i },
  { industry: "industry", words: /\b(welder|sveiser|industri|manufactur\w*|produksjon|cnc)\b/i },
];

export function industryOf(job: PublicJob): Industry {
  if (job.industry && INDUSTRY_ORDER.includes(job.industry)) return job.industry;
  const title = job.title ?? "";
  for (const entry of FALLBACK_PATTERNS) {
    if (entry.words.test(title)) return entry.industry;
  }
  return "construction";
}

function industryCountsFrom(jobs: PublicJob[]): IndustryCount[] {
  const tally = new Map<Industry, number>(INDUSTRY_ORDER.map((k) => [k, 0]));
  for (const job of jobs) {
    const key = industryOf(job);
    tally.set(key, (tally.get(key) ?? 0) + 1);
  }
  return INDUSTRY_ORDER.map((key) => ({ key, ...INDUSTRY_LABELS[key], count: tally.get(key) ?? 0 }));
}

function locationCountsFrom(jobs: PublicJob[]): LocationCount[] {
  const tally = new Map<string, number>();
  for (const job of jobs) {
    const name = (job.location ?? "").trim();
    if (!name) continue;
    tally.set(name, (tally.get(name) ?? 0) + 1);
  }
  return [...tally.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 12);
}

/**
 * The reference on the card, and the last resort when the ATS has not sent one.
 *
 * It is the tail of the slug either way; reading it here means an older ATS
 * deployment still shows a reference rather than a gap.
 */
export function jobReference(job: PublicJob): string | null {
  if (job.reference) return job.reference;
  const match = /am-j-\d{4}-[0-9a-f]+$/.exec((job.public_slug ?? "").toLowerCase());
  return match ? match[0].toUpperCase() : null;
}

/**
 * The picture, from our host, with our mark burned into it.
 *
 * The ATS answers this address by fetching the photograph from the source
 * board, stamping it and caching it, so the picture that ends up on Facebook
 * carries the mark too. A posting with no photograph gets the logo rather than
 * a hole in the row.
 */
export function jobCardImage(job: PublicJob): string {
  if (job.image_url) return /^https?:\/\//.test(job.image_url) ? job.image_url : `${atsBaseUrl()}${job.image_url}`;
  if (job.public_slug) return `${atsBaseUrl()}/api/public/job-card-image/${encodeURIComponent(job.public_slug)}?v=3`;
  return `${atsBaseUrl()}/api/public/job-card-image/fallback`;
}

/** The live firm adverts as board rows, loaded only when the board is read. */
async function firmBoardJobs(): Promise<PublicJob[] | null> {
  try {
    const { fetchFirmAdverts, firmAdvertJob } = await import("@/lib/firm-adverts/board");
    return (await fetchFirmAdverts()).map(firmAdvertJob);
  } catch {
    console.error("[jobs] firm adverts unavailable");
    return null;
  }
}
