import { jobCardImage, jobUrl, type PublicJob } from "@/lib/jobs-fetch";
import { contractLabel } from "@/lib/job-contract";
import { orgDigits, text, type SiteNumbers } from "@/lib/numbers";

/**
 * The six tags that turn a company page into a source something can cite.
 *
 * THE UNPLEASANT TRUTH FIRST, so no money goes on it: a place in an assistant's
 * answer cannot be bought, and anybody selling one is lying. What can be done
 * is different and is achievable. An assistant answering a question searches
 * the web in that second and cites the source that answers it most exactly -
 * not the prettiest, the most precise. So the question is not "how do we get to
 * the top" but "what are we the best source in the world about".
 *
 * THE ANSWER IS NARROW, AND THAT IS ITS POWER. We are not the best source about
 * recruitment. About tradespeople from the EU and EEA taken to work in Norway -
 * citizenship, D-number, HMS card, fagbrev or documented experience - we know
 * things nobody writes down: what is required, how long it takes, what papers,
 * what is paid, what goes wrong.
 *
 * WHAT WAS THERE ON 2 SEPTEMBER 2026, checked live: no JobPosting, no
 * Organization, no FAQ. Nothing to cite. The page said "EU/EEA workers,
 * screened in Europe, ready for Norway", which is nice and is not a fact, and
 * the jobs were on a different host entirely. An assistant reaching
 * arbeidmatch.no saw no jobs at all and moved on.
 *
 * These tags are invisible, change no design, and are the whole difference
 * between a company website and something a machine can quote. Google Jobs
 * reads the same markup, which is the second reason to write it.
 */

const SITE = "https://www.arbeidmatch.no";

/**
 * Every open posting, as JobPosting.
 *
 * ONLY WHAT THE POSTING ACTUALLY SAYS. A JobPosting with an invented salary or
 * an invented employment type is worse than none: it is a false statement in
 * machine-readable form, and it is the kind a jobs aggregator will repeat.
 * Fields the row does not carry are left out, not filled in.
 */
export function JobPostingJsonLd({ jobs }: { jobs: PublicJob[] }) {
  const items = jobs.map(jobPosting).filter(Boolean);

  if (items.length === 0) return null;

  return (
    <script
      type="application/ld+json"
      // Built from our own rows; "<" escaped so no field can close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(items).replace(/</g, "\\u003c") }}
    />
  );
}

/**
 * Google's names for the kind of employment, from the advert's own contract
 * field (ORDER 713). Absent when the advert states none or a kind Google has
 * no word for: an employmentType is a statement, never a guess. "Permanent"
 * says nothing about full or part time, so it is left out too.
 */
export function employmentTypeOf(value: unknown): string | null {
  switch (contractLabel(value)) {
    case "Temporary":
    case "Vikariat":
    case "Seasonal":
      return "TEMPORARY";
    default:
      return null;
  }
}

/** One posting as JobPosting, or null when it has no page of its own. */
export function jobPosting(job: PublicJob): Record<string, unknown> | null {
  const href = jobUrl(job);
  if (!href) return null;

  const posted = job.published_at ?? job.created_at;

  const posting: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "@id": `${SITE}/#job-${job.public_slug}`,
    title: job.title,
    // Absolute, always. `jobUrl` became a path on this site on 3 September
    // 2026, when the advert page moved off the ATS, and a relative url in
    // structured data is a url an aggregator cannot follow.
    url: href.startsWith("http") ? href : `${SITE}${href}`,
    identifier: {
      "@type": "PropertyValue",
      name: "ArbeidMatch",
      value: job.reference ?? job.public_slug,
    },
    // The advert's own text when the page has it (the advert page); the summary of its fields otherwise.
    description: ((job as { description_html?: string | null }).description_html ?? "").trim() || buildDescription(job),
    image: jobCardImage(job),
    hiringOrganization: {
      "@type": "Organization",
      name: job.employer_label ?? "ArbeidMatch Norge AS",
      sameAs: SITE,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        ...placeOf(job.location),
        addressCountry: "NO",
      },
    },
    // The one requirement every posting on this board carries, and the one
    // an assistant is being asked about: EU or EEA citizenship, no visa
    // sponsorship. Stated rather than implied.
    eligibilityToWorkRequirement: "Open to EU and EEA citizens with a passport or national ID card.",
    qualifications: "Trade certificate, or documented equivalent experience. Never beginners.",
    industry: industryLabel(job),
    employmentUnit: { "@type": "Organization", name: "ArbeidMatch Norge AS" },
  };

  if (posted) posting.datePosted = new Date(posted).toISOString().slice(0, 10);
  // Only when the posting states one. An invented figure here is a false
  // statement a jobs aggregator will repeat as ours.
  const baseSalary = baseSalaryOf(job);
  if (baseSalary) posting.baseSalary = baseSalary;
  const employmentType = employmentTypeOf((job as { employment_type?: unknown }).employment_type);
  if (employmentType) posting.employmentType = employmentType;
  // Applying needs a profile first (sign in or create one), so not on this page alone.
  posting.directApply = false;
  const benefit = job.accommodation?.label?.trim();
  if (benefit) posting.jobBenefits = benefit;
  else if (job.accommodation_provided) posting.jobBenefits = "Accommodation";

  return posting;
}

/** A stated amount, or null: a missing, zero or unreadable figure states nothing. */
function amount(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * schema.org's unit for the advert's salary_period (ORDER 1066). A missing
 * period is per hour, which is what rateLine prints; a period it cannot name
 * gives no unit rather than a guessed one.
 */
export function salaryUnitOf(period: unknown): string | null {
  const p = String(period ?? "").trim().toLowerCase();
  if (!p || /hour|time/.test(p)) return "HOUR";
  if (/day|dag|døgn/.test(p)) return "DAY";
  if (/week|uke/.test(p)) return "WEEK";
  if (/month|m[aå]ned|mnd/.test(p)) return "MONTH";
  if (/year|annual|[aå]r(lig)?$/.test(p)) return "YEAR";
  return null;
}

/**
 * The pay the advert states, from the same three sources rateLine reads and in
 * the same order (ORDER 1066): the hourly offer, then a range, then a fixed
 * figure. Null when it states none.
 */
export function baseSalaryOf(job: PublicJob): Record<string, unknown> | null {
  const period = (job as { salary_period?: unknown }).salary_period;
  const unit = typeof job.hourly_rate_offer === "number" ? "HOUR" : salaryUnitOf(period);
  const withUnit = (value: Record<string, unknown>) => ({
    "@type": "MonetaryAmount",
    currency: "NOK",
    value: { "@type": "QuantitativeValue", ...(unit ? { unitText: unit } : {}), ...value },
  });
  const hourly = typeof job.hourly_rate_offer === "number" ? amount(job.hourly_rate_offer) : null;
  if (hourly) return withUnit({ value: hourly });
  const min = amount(job.salary_range_min);
  const max = amount(job.salary_range_max);
  if (job.salary_mode === "range" && min && max) return withUnit(min === max ? { value: min } : { minValue: Math.min(min, max), maxValue: Math.max(min, max) });
  const fixed = amount(job.salary_fixed);
  if (fixed) return withUnit({ value: fixed });
  return null;
}

/**
 * Norway's counties (fylker) from 1 January 2024, when Viken, Vestfold og
 * Telemark and Troms og Finnmark were split again. Source: Regjeringen,
 * "Fylkesinndelingen fra 2024", read 14 December 2026 (ORDER 1066).
 */
export const NORWAY_COUNTIES: readonly string[] = [
  "Agder",
  "Akershus",
  "Buskerud",
  "Finnmark",
  "Innlandet",
  "Møre og Romsdal",
  "Nordland",
  "Oslo",
  "Rogaland",
  "Telemark",
  "Troms",
  "Trøndelag",
  "Vestfold",
  "Vestland",
  "Østfold",
];

/**
 * The place, and its county when the location ends with one (ORDER 1066):
 * "Fyresdal Telemark" is Fyresdal in Telemark. Anything else stays whole in
 * addressLocality, and no county is ever added that the location does not
 * state (his rule of 12 December 2026: a job's place is only the advert's own).
 */
export function placeOf(location: string | null | undefined): { addressLocality: string; addressRegion?: string } {
  const where = String(location ?? "").trim();
  if (!where) return { addressLocality: "Norway" };
  for (const county of NORWAY_COUNTIES) {
    if (where.length <= county.length) continue;
    const tail = where.slice(-county.length);
    const before = where.slice(0, -county.length);
    if (tail.toLowerCase() !== county.toLowerCase() || !/[\s,]$/.test(before)) continue;
    const rest = before.replace(/[\s,]+$/, "").trim();
    if (rest) return { addressLocality: rest, addressRegion: county };
  }
  return { addressLocality: where };
}

/**
 * The description, assembled from what the row actually holds.
 *
 * Nowhere does it say the work is permanent. Of the nine postings open on
 * 2 September, three said permanent and six said nothing at all, and what a job
 * is belongs in that job's advert, put there by the company hiring, not in a
 * sentence generated on a front page. Some projects run to a term and we have
 * nothing to guarantee before we know.
 */
function buildDescription(job: PublicJob): string {
  const parts: string[] = [];
  const where = (job.location ?? "").trim();
  const trade = (job.category ?? "").trim();
  if (trade && where) parts.push(`${trade} work in ${where}, Norway.`);
  else if (where) parts.push(`Work in ${where}, Norway.`);
  else parts.push("Work in Norway.");

  parts.push("Open to EU and EEA citizens with a passport or national ID card. The advert says whether travel is included.");
  parts.push("Trade certificate or documented equivalent experience.");
  const benefitLine = job.accommodation?.label?.trim();
  if (benefitLine) parts.push(`${benefitLine}.`);
  else if (job.accommodation_provided) parts.push("Accommodation.");
  if (job.rotation) parts.push(`Rotation: ${job.rotation}.`);
  return parts.join(" ");
}

function industryLabel(job: PublicJob): string {
  switch (job.industry) {
    case "automotive":
      return "Car workshops";
    case "industry":
      return "Industry and manufacturing";
    case "electrical":
      return "Electrical installation";
    default:
      return "Building and civil works";
  }
}

/**
 * Who we are, with the numbers that can be checked rather than the adjectives.
 *
 * An organisation record with a real organisasjonsnummer and a real address is
 * the difference between a claim and a fact, and a fact is what gets cited.
 */
export function OrganizationJsonLd({ openJobs, numbers }: { openJobs: number; numbers: SiteNumbers }) {
  // ORDER 302: the org number and the street are RecOS's; a missing one is left out of the record.
  const orgNumber = orgDigits(text(numbers, "company_org_number"));
  const street = text(numbers, "company_street_address");
  const organization = {
    "@context": "https://schema.org",
    "@type": ["Organization", "EmploymentAgency"],
    "@id": `${SITE}/#organization`,
    name: "ArbeidMatch Norge AS",
    legalName: "ArbeidMatch Norge AS",
    url: SITE,
    logo: `${SITE}/logo.png`,
    /**
     * The registry number, which is what makes the rest of the record checkable
     * and is therefore the one field here that must not be approximate.
     *
     * CORRECTED 3 September 2026. It shipped the day before as 934 592 776,
     * which is not us. Checked against the Enhetsregisteret: ARBEIDMATCH NORGE
     * AS is the number now held in RecOS (company_org_number), registered
     * 12 June 2025. A wrong number in an Organization block is worse than none:
     * it is an invitation to look us up and find somebody else.
     */
    ...(orgNumber ? { identifier: { "@type": "PropertyValue", name: "Organisasjonsnummer", value: orgNumber } } : {}),
    address: {
      "@type": "PostalAddress",
      ...(street ? { streetAddress: street } : {}),
      addressLocality: "Ranheim",
      postalCode: "7056",
      addressCountry: "NO",
    },
    areaServed: { "@type": "Country", name: "Norway" },
    knowsAbout: [
      "Recruiting tradespeople from the EU and EEA to Norway",
      "D-number and tax card for foreign workers in Norway",
      "HMS card (HMS-kort) for construction work in Norway",
      "Fagbrev and documented equivalent experience",
      "Bemanning and staffing in Norwegian construction",
    ],
    numberOfEmployees: { "@type": "QuantitativeValue", minValue: 1 },
    makesOffer: {
      "@type": "Offer",
      itemOffered: { "@type": "Service", name: "Recruitment and staffing of EU/EEA tradespeople in Norway" },
      availability: openJobs > 0 ? "https://schema.org/InStock" : "https://schema.org/LimitedAvailability",
    },
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }} />;
}
