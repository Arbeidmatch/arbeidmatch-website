"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useSiteNumbers } from "@/components/NumbersProvider";
import { nok, num, numberSpan } from "@/lib/numbers";
import {
  Anchor,
  Bolt,
  Briefcase,
  Building2,
  Car,
  Factory,
  Flame,
  HardHat,
  LucideIcon,
  Sparkles,
  Star,
  Truck,
  Utensils,
  Waves,
  Wrench,
  X,
} from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { REQUEST_INDUSTRY_ROLE_GROUPS } from "@/lib/industry-roles";
import { carriedIndustryAndRole } from "@/lib/request-carried-industry";
import { ROLE_SKILLS } from "@/lib/role-skills";
import {
  ALL_TRADE_FIELD_KEYS,
  buildRoleDetails,
  collectLanguageTradeInvalid,
  collectServiceInvalid,
  collectStaffingSiteInvalid,
  STAFFING_SITE_FIELD_KEYS,
  EMPTY_ROLE_ANSWERS,
  getTradeQuestions,
  INTERVIEW_ROUND_OPTIONS,
  LANGUAGE_LEVELS,
  norwegianNeedsReason,
  parseHoursPerWeek,
  PROBATION_OPTIONS,
  ROLE_LANGUAGE_FIELD_KEYS,
  ROLE_QUESTION_INDUSTRIES,
  ROLE_RECRUITMENT_FIELD_KEYS,
  ROLE_STAFFING_FIELD_KEYS,
  roleDetailsRequirementsBlock,
  SHIFT_PATTERNS,
  tradeFieldKey,
  YES_NO,
  type RoleAnswers,
  type RoleQuestion,
} from "@/lib/request-role-questions";
import { contactIsComplete, knownContactFromToken, realContactValue } from "@/lib/request-contact-placeholders";
import { SUPPORT_PAGE_PATH } from "@/lib/supportPage";
import {
  contractTypeForService,
  isRequesterKind,
  isServiceAllowedFor,
  keepServiceIfAllowed,
  readCarriedServiceChoice,
  presentationRequesterKind,
  serviceCardsFor,
  ADVERT_FORM_PATH,
  serviceChoiceStorageKey,
  type RequestServiceKey,
  type RequesterKind,
} from "@/lib/request-service";
import { conditionsAskedFor, withoutConditionAnswers, wizardStepOrder } from "@/lib/request-wizard-steps";
import { addTypedLocation, listedPlace, normalizePlaceName } from "@/lib/request-location";
import PayAndConditions from "@/components/rask-foresporsel/PayAndConditions";
import {
  ANSWER_MODE_STORAGE_KEY,
  checkPayConditions,
  fetchPayFloors,
  isAnswerMode,
  parseKroner,
  payFieldErrors,
  selectPayFloor,
  toggleBenefit,
  tradeKeyForWizardIndustry,
  type AnswerMode,
  type Benefit,
  type PayFloorRow,
} from "@/lib/pay-conditions";
import {
  fill,
  optionLabel,
  positionLabel,
  REQUEST_WORDS,
  requestLangFrom,
  roleDetailRowLabel,
  skillLabel,
  tradeQuestionText,
  type WordKey,
} from "./request-words";

type TokenData = {
  company: string;
  email: string;
  job_summary: string;
  org_number?: string;
  full_name?: string;
  phone?: string;
  gdpr_consent?: boolean;
  how_did_you_hear?: string | null;
  isPartner?: boolean;
  isOwner?: boolean;
  partnerCompanyName?: string;
  industry?: string | null;
  role?: string | null;
  /** A ticket a personalised presentation carries (src/lib/presentation-request-ticket.ts). */
  isPresentation?: boolean;
  /** That ticket, still live: it opens the wizard without the OTP step. */
  presentationTicket?: boolean;
};

type RequestForm = {
  companyName: string;
  orgNumber: string;
  /** Ticked on step 0 by a presentation's client, who skipped the OTP step where everyone else consents. */
  acceptPrivacy: boolean;
  acceptTerms: boolean;
  contactFirstName: string;
  contactLastName: string;
  roleInCompany: string;
  contactEmail: string;
  /** E.164 country prefix, without local digits */
  contactPhonePrefix: string;
  /** Local number, digits only, max 15 */
  contactPhone: string;
  industry: string;
  workerType: string;
  trade: string;
  tradeOther: string;
  experience: string;
  certification: string[];
  certificationsOther: string;
  candidates: number;
  contractType: string;
  hiringType: string;
  /** Asked before the service: an agency is never offered staffing (src/lib/request-service.ts). */
  requesterKind: RequesterKind | "";
  /**
   * Language, trade and service questions (src/lib/request-role-questions.ts).
   * Job advertising does not reach them: it leaves this wizard for /annonse/ny.
   */
  roleAnswers: RoleAnswers;
  jobSummary: string;
  salary: string;
  salaryPeriod: "per hour" | "per month";
  salaryMode: "Range" | "Fixed";
  overtime: string;
  accommodation: string;
  /** NOK or free text; only used when accommodation is we-help option */
  accommodationCost: string;
  /** Stored as employer_requests.international_travel text: company_covered | own_responsibility */
  internationalTransport: string;
  localTransport: string;
  urgency: string;
  city: string;
  locations: string[];
  startDateMode: "Immediate" | "Specific start date";
  startDate: string;
  salaryMin: string;
  salaryMax: string;
  qualification: string;
  /** Stored as employer_requests.d_number: has_d_number | we_handle */
  dNumberChoice: "has_d_number" | "we_handle" | "";
  /** Norwegian licence classes (multi) or "No driving license required" (exclusive) */
  driverLicenseSelections: string[];
  tradeCertificatePreferred: "Yes" | "No";
  customerCommunicationRequired: "Yes" | "No";
  /** Written by the employer, one task per line. Never a fixed list: it once was, lifted from one workshop's ad. */
  workTasks: string;
  personalQualities: string[];
  offerItems: string[];
  additionalNotes: string;
  subscribeUpdates: boolean;
  /** Exact label from rotation dropdown; also appended to requirements on submit */
  rotationSchedule: string;
  howDidYouHear: string;
  socialMediaPlatform: string;
  socialMediaOther: string;
  howDidYouHearOther: string;
  referralCompanyName: string;
  referralEmail: string;
};

const ACCOMMODATION_WE_HELP = "We help find accommodation";
const ACCOMMODATION_CANDIDATE_OWN = "Candidate finds own";

const ROTATION_SCHEDULE_OPTIONS = [
  "No rotation / Standard schedule",
  "1 week on / 1 week off",
  "2 weeks on / 2 weeks off",
  "3 weeks on / 3 weeks off",
  "4 weeks on / 4 weeks off",
  "5 weeks on / 5 weeks off",
  "6 weeks on / 6 weeks off",
  "7 weeks on / 7 weeks off",
  "8 weeks on / 8 weeks off",
] as const;

function rotationScheduleToPayloadFields(schedule: string): {
  hasRotation: string;
  rotationWeeksOn: string;
  rotationWeeksOff: string;
} {
  if (schedule === "No rotation / Standard schedule") {
    return { hasRotation: "No", rotationWeeksOn: "", rotationWeeksOff: "" };
  }
  for (let n = 1; n <= 8; n += 1) {
    const label = n === 1 ? "1 week on / 1 week off" : `${n} weeks on / ${n} weeks off`;
    if (schedule === label) {
      return { hasRotation: "Yes", rotationWeeksOn: String(n), rotationWeeksOff: String(n) };
    }
  }
  return { hasRotation: "No", rotationWeeksOn: "", rotationWeeksOff: "" };
}

const PHONE_PREFIX_OPTIONS = [
  { value: "+47", label: "+47 (NO)" },
  { value: "+46", label: "+46 (SE)" },
  { value: "+45", label: "+45 (DK)" },
] as const;

const HOW_DID_YOU_HEAR_OPTIONS = [
  "Referral from another company",
  "Google search",
  "LinkedIn",
  "Social media",
  "Industry event or conference",
  "Other",
] as const;

const NO_DRIVING_LICENSE_REQUIRED = "No driving license required";

const NORWEGIAN_DRIVING_LICENSE_CLASSES = [
  "AM",
  "A1",
  "A2",
  "A",
  "B",
  "B+E",
  "C1",
  "C1+E",
  "C",
  "C+E",
  "D1",
  "D1+E",
  "D",
  "D+E",
  "T",
] as const;

function formatDriverLicenseForPayload(selections: string[]): string {
  if (selections.includes(NO_DRIVING_LICENSE_REQUIRED)) return NO_DRIVING_LICENSE_REQUIRED;
  return selections.join(", ");
}

/**
 * The three services, as the client chooses between them.
 *
 * THE OWNER, 10 September 2026: the client must pick one of our services -
 * staffing, recruitment or advertising - and each needs a line saying what
 * happens. The field used to be optional, with two options named after nothing
 * the ATS sorts by, and "Recruitment of personnel for companies" preselected, so
 * every request arrived as recruitment whether the client meant it or not.
 *
 * The values are the ATS's own service keys (ats-recruitment
 * src/lib/requests/service-type.ts), which the intake reads into service_type,
 * so the request lands in the right list without anyone filing it.
 *
 * THE OWNER, 24 September 2026: four services, with sourcing beside
 * recruitment, job advertising shown as coming soon and not selectable, and no
 * staffing for a firm that is itself an agency. The help lines are the English
 * of the Norwegian cards on /request (REQUEST_SERVICE_CARDS_NB).
 */
// The labels and help lines are in request-words.ts (English and Norwegian); the values are what is stored.
const SERVICE_OPTIONS: ReadonlyArray<{ value: RequestServiceKey; labelKey: WordKey; helpKey: WordKey; comingSoon: boolean }> = [
  { value: "staffing", labelKey: "serviceStaffingLabel", helpKey: "serviceStaffingHelp", comingSoon: false },
  { value: "recruitment", labelKey: "serviceRecruitmentLabel", helpKey: "serviceRecruitmentHelp", comingSoon: false },
  { value: "sourcing", labelKey: "serviceSourcingLabel", helpKey: "serviceSourcingHelp", comingSoon: false },
  { value: "advertising", labelKey: "serviceAdvertisingLabel", helpKey: "serviceAdvertisingHelp", comingSoon: false },
];

const REQUESTER_KIND_OPTIONS: ReadonlyArray<{ value: RequesterKind; labelKey: WordKey; helpKey: WordKey }> = [
  { value: "own_operation", labelKey: "kindOwnLabel", helpKey: "kindOwnHelp" },
  { value: "agency", labelKey: "kindAgencyLabel", helpKey: "kindAgencyHelp" },
];

function serviceLabel(t: Record<WordKey, string>, value: string): string {
  const option = SERVICE_OPTIONS.find((o) => o.value === value);
  return option ? t[option.labelKey] : value;
}

const WIZARD_STEP_FIELD_KEYS: Record<number, readonly string[]> = {
  0: [
    "companyName",
    "orgNumber",
    "contactFirstName",
    "contactLastName",
    "contactEmail",
    "contactPhone",
    "howDidYouHear",
    "referralCompanyName",
    "referralEmail",
    "acceptPrivacy",
    "acceptTerms",
  ],
  1: [
    "requesterKind",
    "hiringType",
    "advertisingHandoff",
    "industry",
    "workerType",
    "contractType",
    "locations",
    "startDate",
    "candidates",
    ...STAFFING_SITE_FIELD_KEYS,
  ],
  2: [
    "salaryMin",
    "salaryMax",
    "accommodation",
    "localTransport",
    "internationalTransport",
    ...ROLE_STAFFING_FIELD_KEYS,
    ...ROLE_RECRUITMENT_FIELD_KEYS,
  ],
  3: ["qualification", "dNumberChoice", ...ROLE_LANGUAGE_FIELD_KEYS, ...ALL_TRADE_FIELD_KEYS],
  4: ["workTasks"],
  5: ["personalQualities"],
  6: [],
  7: [],
  8: [],
};

function collectWizardStepInvalid(s: number, f: RequestForm): Set<string> {
  const invalid = new Set<string>();
  if (s === 0) {
    if (f.companyName.trim().length < 2) invalid.add("companyName");
    if (f.orgNumber.trim().length < 9) invalid.add("orgNumber");
    if (f.contactFirstName.trim().length < 1) invalid.add("contactFirstName");
    if (f.contactLastName.trim().length < 1) invalid.add("contactLastName");
    if (!f.contactEmail.includes("@")) invalid.add("contactEmail");
    if (f.contactPhone.replace(/\D/g, "").length < 6) invalid.add("contactPhone");
    if (!f.howDidYouHear.trim()) invalid.add("howDidYouHear");
    // Everyone confirms having read the privacy notice, and accepts the terms, where they type their details.
    if (!f.acceptPrivacy) invalid.add("acceptPrivacy");
    if (!f.acceptTerms) invalid.add("acceptTerms");
    if (f.howDidYouHear === "Referral from another company") {
      if (f.referralCompanyName.trim().length < 2) invalid.add("referralCompanyName");
      const refEmail = f.referralEmail.trim();
      if (refEmail.length > 0 && !refEmail.includes("@")) invalid.add("referralEmail");
    }
  } else if (s === 1) {
    if (!isRequesterKind(f.requesterKind)) invalid.add("requesterKind");
    // One of the services open today, and never staffing for an agency.
    if (!isServiceAllowedFor(f.hiringType, f.requesterKind || null)) invalid.add("hiringType");
    // Job advertising goes on at /annonse/ny, never through the rest of this wizard.
    if (f.hiringType === "advertising") {
      invalid.add("advertisingHandoff");
      return invalid;
    }
    if (!f.industry) invalid.add("industry");
    if (!f.workerType.trim()) invalid.add("workerType");
    if (f.candidates < 1) invalid.add("candidates");
    // Staffing has no contract type to choose (the owner, 24 September 2026).
    if (f.hiringType !== "staffing" && !f.contractType) invalid.add("contractType");
    if (f.locations.length === 0) invalid.add("locations");
    if (f.startDateMode === "Specific start date" && !f.startDate.trim()) invalid.add("startDate");
    if (f.hiringType === "staffing") for (const k of collectStaffingSiteInvalid(f.roleAnswers)) invalid.add(k);
  } else if (s === 2) {
    if (!f.salaryMin.trim()) invalid.add("salaryMin");
    if (!f.salaryMax.trim()) invalid.add("salaryMax");
    if (f.accommodation !== ACCOMMODATION_WE_HELP && f.accommodation !== ACCOMMODATION_CANDIDATE_OWN) {
      invalid.add("accommodation");
    }
    if (!f.localTransport) invalid.add("localTransport");
    if (f.internationalTransport !== "company_covered" && f.internationalTransport !== "own_responsibility") {
      invalid.add("internationalTransport");
    }
    for (const k of collectServiceInvalid(f.hiringType, f.roleAnswers)) invalid.add(k);
  } else if (s === 3) {
    if (!f.qualification) invalid.add("qualification");
    if (f.dNumberChoice !== "has_d_number" && f.dNumberChoice !== "we_handle") invalid.add("dNumberChoice");
    for (const k of collectLanguageTradeInvalid(f.hiringType, f.industry, f.workerType, f.roleAnswers)) invalid.add(k);
  } else if (s === 4) {
    if (f.workTasks.trim().length < 10) invalid.add("workTasks");
  } else if (s === 5) {
    if (f.personalQualities.length === 0) invalid.add("personalQualities");
  }
  return invalid;
}

// Step 0 = Company & Contact (sarit pentru parteneri/owner)
// Which steps a client sees, and in what order: wizardStepOrder in
// src/lib/request-wizard-steps.ts (9 for the site, 8 for partners/owner, and
// the short wizard for a presentation's ticket).

const CITY_OPTIONS = [
  "Oslo", "Bergen", "Trondheim", "Stavanger", "Kristiansand", "Drammen", "Tromso", "Fredrikstad",
  "Sandnes", "Sarpsborg", "Bodo", "Sandefjord", "Alesund", "Porsgrunn", "Haugesund", "Arendal",
  "Tonsberg", "Moss", "Hamar", "Lillehammer", "Molde", "Harstad", "Gjovik", "Halden", "Kongsberg",
  "Larvik", "Skien", "Horten", "Askoy", "Jessheim", "Alta", "Narvik", "Kongsvinger", "Mo i Rana",
  "Steinkjer", "Namsos", "Levanger", "Verdal", "Elverum", "Brumunddal", "Ringerike", "Honefoss",
];

// One list with the trade questions, so a category never goes without its questions.
const INDUSTRY_OPTIONS: string[] = [...ROLE_QUESTION_INDUSTRIES];

const WORKER_TYPES_BY_INDUSTRY: Record<string, string[]> = {
  Electrical: [
    "Electrician",
    "Industrial electrician",
    "Automation technician",
    "Service technician",
    "Low voltage technician",
    "Fiber optic technician",
    "Telecom technician",
    "Solar installer",
    "Other",
  ],
  "Plumbing and HVAC (VVS)": [
    "Plumber",
    "HVAC technician",
    "Ventilation installer",
    "Refrigeration technician",
    "Pipe fitter",
    "Sprinkler installer",
    "Other",
  ],
  Construction: [
    "Carpenter",
    "Formworker",
    "Concrete worker",
    "Steel fixer",
    "Construction worker",
    "Bricklayer",
    "Roofer",
    "Scaffolder",
    "Drywall installer",
    "Painter",
    "Tile layer",
    "Floor layer",
    "Insulation worker",
    "Plasterer",
    "Demolition worker",
    "General construction laborer",
    "Other",
  ],
  "Welding and Metal": [
    "Welder",
    "TIG welder",
    "MIG/MAG welder",
    "Industrial mechanic",
    "CNC operator",
    "Metal fabricator",
    "Pipe welder",
    "Plate worker",
    "Sheet metal worker",
    "Maintenance mechanic",
    "Turner",
    "Mill operator",
    "Other",
  ],
  Logistics: [
    "Truck driver",
    "Driver",
    "Forklift operator",
    "Warehouse worker",
    "Delivery driver",
    "Terminal worker",
    "Picker/Packer",
    "Logistics coordinator",
    "Bus driver",
    "Van driver",
    "Crane operator",
    "Other",
  ],
  "Industry and Production": [
    "Machine operator",
    "Production worker",
    "Industrial worker",
    "Process operator",
    "Assembly worker",
    "Packaging operator",
    "Factory worker",
    "Excavator operator",
    "Wheel loader operator",
    "Road worker",
    "Asphalt worker",
    "Tunnel worker",
    "Other",
  ],
  Cleaning: [
    "Cleaner",
    "Industrial cleaner",
    "Housekeeping staff",
    "Janitor",
    "Window cleaner",
    "Facility technician",
    "Special cleaning operator",
    "Other",
  ],
  HoReCa: [
    "Chef",
    "Cook",
    "Sous chef",
    "Pizza chef",
    "Baker",
    "Kitchen assistant",
    "Waiter",
    "Dishwasher",
    "Bartender",
    "Hotel receptionist",
    "Pastry chef",
    "Other",
  ],
  Healthcare: [
    "Nurse",
    "Practical nurse",
    "Healthcare assistant",
    "Care worker",
    "Elderly care worker",
    "Personal assistant",
    "Physiotherapist",
    "Other",
  ],
};

const CERTIFICATIONS_BY_WORKER_TYPE: Record<string, string[]> = {
  Electrician: ["DSB authorization", "Trade certificate", "Other"],
  "Industrial electrician": ["DSB authorization", "Trade certificate", "Other"],
  "Automation technician": ["Trade certificate", "Other"],
  "Service technician": ["Trade certificate", "Other"],
  "Low voltage technician": ["Trade certificate", "Other"],
  "Fiber optic technician": ["Trade certificate", "Other"],
  "Telecom technician": ["Trade certificate", "Other"],
  "Solar installer": ["Trade certificate", "Other"],
  Plumber: ["Trade certificate", "Other"],
  "HVAC technician": ["Trade certificate", "Other"],
  "Ventilation installer": ["Trade certificate", "Other"],
  "Refrigeration technician": ["Trade certificate", "Other"],
  "Pipe fitter": ["Trade certificate", "Other"],
  "Sprinkler installer": ["Trade certificate", "Other"],
  Carpenter: ["Trade certificate", "Other"],
  Formworker: ["Trade certificate", "Other"],
  "Concrete worker": ["Trade certificate", "Other"],
  "Steel fixer": ["Trade certificate", "Other"],
  "Construction worker": ["Trade certificate", "Other"],
  Bricklayer: ["Trade certificate", "Other"],
  Roofer: ["Trade certificate", "Other"],
  Scaffolder: ["Trade certificate", "Other"],
  "Drywall installer": ["Trade certificate", "Other"],
  Painter: ["Trade certificate", "Other"],
  "Tile layer": ["Trade certificate", "Other"],
  "Floor layer": ["Trade certificate", "Other"],
  "Insulation worker": ["Trade certificate", "Other"],
  Plasterer: ["Trade certificate", "Other"],
  "Demolition worker": ["Trade certificate", "Other"],
  "General construction laborer": ["None required", "Other"],
  Welder: ["ISO 9606", "NDT Level II", "Other"],
  "TIG welder": ["ISO 9606", "NDT Level II", "Other"],
  "MIG/MAG welder": ["ISO 9606", "NDT Level II", "Other"],
  "Industrial mechanic": ["Trade certificate", "Other"],
  "CNC operator": ["Trade certificate", "Other"],
  "Metal fabricator": ["Trade certificate", "Other"],
  "Pipe welder": ["ISO 9606", "NDT Level II", "Other"],
  "Plate worker": ["Trade certificate", "Other"],
  "Sheet metal worker": ["Trade certificate", "Other"],
  "Maintenance mechanic": ["Trade certificate", "Other"],
  Turner: ["Trade certificate", "Other"],
  "Mill operator": ["Trade certificate", "Other"],
  "Truck driver": [
    "Driver's license C",
    "Driver's license CE",
    "Driver's license C1",
    "Driver's license C1E",
    "Professional competence certificate (YSK / Code 95)",
    "ADR certificate",
    "Digital tachograph card",
    "Other",
  ],
  Driver: [
    "Driver's license B",
    "Driver's license BE (trailer / remorca E)",
    "Driver's license C",
    "Driver's license C1",
    "Professional competence certificate (YSK / Code 95, where required)",
    "Other",
  ],
  "Forklift operator": ["Forklift certificate", "Other"],
  "Warehouse worker": ["Forklift certificate", "Other"],
  "Delivery driver": [
    "Driver's license B",
    "Driver's license BE (trailer / remorca E)",
    "Driver's license C1",
    "Driver's license C",
    "Professional competence certificate (YSK / Code 95, where required)",
    "Other",
  ],
  "Terminal worker": ["Forklift certificate", "Other"],
  "Picker/Packer": ["None required", "Other"],
  "Logistics coordinator": ["None required", "Other"],
  "Bus driver": [
    "Driver's license D",
    "Driver's license DE",
    "Professional competence certificate (YSK / Code 95)",
    "Passenger transport qualification (YKB, where required)",
    "Other",
  ],
  "Van driver": [
    "Driver's license B",
    "Driver's license BE (trailer / remorca E)",
    "Driver's license C1",
    "Professional competence certificate (YSK / Code 95, where required)",
    "Other",
  ],
  "Crane operator": ["Crane operator certificate", "Other"],
  "Machine operator": ["Trade certificate", "Other"],
  "Production worker": ["None required", "Other"],
  "Industrial worker": ["ATEX/EX", "Other"],
  "Process operator": ["Trade certificate", "Other"],
  "Assembly worker": ["None required", "Other"],
  "Packaging operator": ["None required", "Other"],
  "Factory worker": ["None required", "Other"],
  "Excavator operator": ["Machine operator certificate", "Other"],
  "Wheel loader operator": ["Machine operator certificate", "Other"],
  "Road worker": ["None required", "Other"],
  "Asphalt worker": ["None required", "Other"],
  "Tunnel worker": ["None required", "Other"],
  Cleaner: ["None required", "Other"],
  "Industrial cleaner": ["None required", "Other"],
  "Housekeeping staff": ["None required", "Other"],
  Janitor: ["None required", "Other"],
  "Window cleaner": ["None required", "Other"],
  "Facility technician": ["None required", "Other"],
  "Special cleaning operator": ["None required", "Other"],
  Chef: ["Food safety certificate", "Other"],
  Cook: ["Food safety certificate", "Other"],
  "Sous chef": ["Food safety certificate", "Other"],
  "Pizza chef": ["Food safety certificate", "Other"],
  Baker: ["Food safety certificate", "Other"],
  "Kitchen assistant": ["Food safety certificate", "Other"],
  Waiter: ["Food safety certificate", "Other"],
  Dishwasher: ["Food safety certificate", "Other"],
  Bartender: ["Food safety certificate", "Other"],
  "Hotel receptionist": ["None required", "Other"],
  "Pastry chef": ["Food safety certificate", "Other"],
  Nurse: ["Healthcare authorization", "Other"],
  "Practical nurse": ["Healthcare authorization", "Other"],
  "Healthcare assistant": ["Healthcare authorization", "Other"],
  "Care worker": ["Healthcare authorization", "Other"],
  "Elderly care worker": ["Healthcare authorization", "Other"],
  "Personal assistant": ["Healthcare authorization", "Other"],
  Physiotherapist: ["Healthcare authorization", "Other"],
  Other: ["None required", "Other"],
};

// IMPORTANT: Never pre-fill form fields from tokenData, DB, or external APIs.
// Forms must always start empty. Users enter their own data.
// Brønnøysund autocomplete is allowed but must not auto-populate from token.
const initialForm: RequestForm = {
  companyName: "",
  orgNumber: "",
  contactFirstName: "",
  contactLastName: "",
  acceptPrivacy: false,
  acceptTerms: false,
  roleInCompany: "",
  contactEmail: "",
  contactPhonePrefix: "+47",
  contactPhone: "",
  industry: "",
  workerType: "",
  trade: "",
  tradeOther: "",
  experience: "",
  certification: [],
  certificationsOther: "",
  candidates: 1,
  contractType: "",
  hiringType: "",
  requesterKind: "",
  roleAnswers: EMPTY_ROLE_ANSWERS,
  jobSummary: "",
  salary: "",
  salaryPeriod: "per hour",
  salaryMode: "Range",
  overtime: "",
  accommodation: ACCOMMODATION_CANDIDATE_OWN,
  accommodationCost: "",
  internationalTransport: "",
  localTransport: "",
  urgency: "",
  city: "",
  locations: [],
  startDateMode: "Immediate",
  startDate: "",
  salaryMin: "",
  salaryMax: "",
  qualification: "",
  dNumberChoice: "",
  driverLicenseSelections: [],
  tradeCertificatePreferred: "No",
  customerCommunicationRequired: "No",
  workTasks: "",
  personalQualities: [],
  offerItems: [],
  additionalNotes: "",
  subscribeUpdates: false,
  rotationSchedule: ROTATION_SCHEDULE_OPTIONS[0],
  howDidYouHear: "",
  socialMediaPlatform: "",
  socialMediaOther: "",
  howDidYouHearOther: "",
  referralCompanyName: "",
  referralEmail: "",
};

const PERSONAL_QUALITY_OPTIONS = [
  "Accurate",
  "Quality-conscious",
  "Solution-oriented",
  "Independent",
  "Team player",
  "Service-minded",
  "Clear communicator",
] as const;

const OFFER_OPTIONS = [
  "Competitive terms",
  "Professional development",
  "Training opportunities",
] as const;

const labelClass = "mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-[#C9A84C]";
const fieldErrorTextClass = "mt-1 text-[12px] text-[#ef4444]";

function wizardInputClass(invalid: boolean, extraClass = "") {
  return [
    "w-full min-h-[44px] rounded-[12px] bg-white/[0.05] px-4 py-3 text-sm text-white placeholder:text-white/55",
    "focus:outline-none focus:border-2 focus:border-[#C9A84C]",
    invalid ? "border-2 border-[#ef4444]" : "border border-white/10",
    extraClass,
  ]
    .filter(Boolean)
    .join(" ");
}

function wizardGroupShell(invalid: boolean, extraClass = "") {
  if (!invalid) return extraClass || "";
  return ["rounded-[12px] border-2 border-[#ef4444] p-2", extraClass].filter(Boolean).join(" ");
}

const INDUSTRY_ICONS: Record<string, LucideIcon> = {
  Building: HardHat,
  Infrastructure: Building2,
  Welding: Flame,
  Electrical: Bolt,
  Production: Factory,
  Logistics: Truck,
  Cleaning: Sparkles,
  Hospitality: Utensils,
  Automotive: Car,
  Offshore: Anchor,
  "Fish Industry": Waves,
};

const CHECK_ROLE_GROUPS: Array<{ industry: string; icon: LucideIcon; roles: string[] }> = REQUEST_INDUSTRY_ROLE_GROUPS.map(
  ({ industry, roles }) => ({
    industry,
    icon: INDUSTRY_ICONS[industry]!,
    roles: [...roles],
  }),
);

function OptionCard({
  label,
  sublabel,
  selected,
  onClick,
  icon,
  className,
  labelClassName,
  disabled = false,
}: {
  label: string;
  sublabel?: string;
  selected: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  className?: string;
  labelClassName?: string;
  /** Shown, never selectable (a service that is coming soon). */
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[12px] border px-4 py-4 text-left transition-all duration-150 focus:outline-none focus-visible:border-2 focus-visible:border-[#C9A84C] ${
        disabled
          ? "cursor-not-allowed border-white/10 bg-white/[0.02] text-white/45"
          : selected
            ? "border-[#C9A84C] bg-[rgba(201,168,76,0.10)] text-[#C9A84C]"
            : "border-white/10 bg-white/[0.03] text-white hover:border-[rgba(201,168,76,0.4)]"
      } ${className || ""}`}
    >
      <span className="flex items-center gap-3">
        {icon}
        <span>
          <span className={`block text-[14px] font-semibold leading-tight ${labelClassName || ""}`}>{label}</span>
          {sublabel ? <span className="block text-xs text-white/50 mt-0.5">{sublabel}</span> : null}
        </span>
      </span>
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150 ${
          selected ? "border-[#C9A84C] bg-[#C9A84C]" : "border-white/20"
        }`}
      >
        {selected ? (
          <svg viewBox="0 0 20 20" className="h-3 w-3 text-[#0f1923]" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M4 10l4 4 8-8" />
          </svg>
        ) : null}
      </span>
    </button>
  );
}

/** A row of answer buttons: one choice or several. Picking a chosen one again clears it. */
function ChoiceChips({
  options,
  selected,
  onPick,
  invalid,
  ariaLabel,
  labelFor = (value: string) => value,
}: {
  options: readonly string[];
  selected: readonly string[];
  onPick: (value: string) => void;
  invalid?: boolean;
  ariaLabel?: string;
  /** What the client reads for an option; the value picked stays the option itself. */
  labelFor?: (value: string) => string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={wizardGroupShell(!!invalid, "flex flex-wrap gap-2")}>
      {options.map((opt) => {
        const on = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(opt)}
            className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm focus:outline-none focus-visible:border-2 focus-visible:border-[#C9A84C] ${
              on ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/70"
            }`}
          >
            {labelFor(opt)}
          </button>
        );
      })}
    </div>
  );
}

export default function RequestTokenPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  /** Default wizard for /request/[token] links after OTP verification. Only ?start=choice opens the entry cards first. */
  const startWizard = searchParams.get("start") !== "choice";
  const SEARCH_MESSAGES = [
    "Connecting to candidate database...",
    "Searching registered profiles...",
    "Matching role requirements...",
    "Analyzing availability...",
    "Cross-referencing location data...",
    "Finalizing results...",
    "Almost ready...",
  ] as const;

  const [step, setStep] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitNotice, setSubmitNotice] = useState("");
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
  const [submitSuccessFullName, setSubmitSuccessFullName] = useState("");
  const [submitSuccessReference, setSubmitSuccessReference] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState<RequestForm>(initialForm);
  const [tokenGate, setTokenGate] = useState<"loading" | "ready" | "blocked" | "error">("loading");
  // Partenerii existenti si owner-ul ArbeidMatch sar Step 0
  const [isPartnerOrOwner, setIsPartnerOrOwner] = useState(false);
  /**
   * Opened from a personalised presentation's ticket. Such a client gets the
   * short wizard (owner, 24 September 2026): no pay and conditions step, which
   * the ATS asks per position afterwards, and the optional steps folded into
   * the review.
   */
  const [isPresentation, setIsPresentation] = useState(false);
  /**
   * The owner, 28 September 2026: a client who comes from a presentation we
   * sent reads this wizard in Norwegian; everyone from the site keeps English.
   * Only the words change (request-words.ts); every stored value stays English.
   */
  const lang = requestLangFrom({
    presentationTicket: isPresentation,
    source: searchParams.get("source"),
    deck: searchParams.get("deck"),
  });
  const t = REQUEST_WORDS[lang];
  // ORDER 302: the reply window and the early-bird prices are RecOS's; a missing value hides its line or badge.
  const numbers = useSiteNumbers();
  const respondSpan = numberSpan(num(numbers, "reply_days_employer_request_min"), num(numbers, "reply_days_employer_request_max"));
  const earlyProfiles = nok(num(numbers, "early_bird_profiles_nok"));
  const earlyHire = nok(num(numbers, "early_bird_hire_nok"));
  const langAttr = lang === "no" ? "nb" : undefined;
  const opt = (value: string) => optionLabel(lang, value);
  /** A title inside a Norwegian sentence starts small ("en tømrer"); "CNC-operatør" keeps its capitals. English is left as written. */
  const roleInSentence = (role: string) =>
    lang === "no" && /^\p{Lu}\p{Ll}/u.test(role) ? role.charAt(0).toLowerCase() + role.slice(1) : role;
  const FIELD_ERROR_MSG = t.fieldRequired;
  const DETAILED_OFFER_NOTE = t.detailedOfferNote;
  const OPTIONAL_TAG = <span className="font-normal normal-case tracking-normal text-white/55">{t.optional}</span>;
  // Pay and conditions: asked for recruitment and sourcing, never for staffing,
  // which we arrange with the client (his rule, 24 September 2026).
  const askConditions = conditionsAskedFor(form.hiringType);
  const stepOrder = useMemo(
    () => wizardStepOrder({ shortWizard: isPresentation, skipContact: isPartnerOrOwner, askConditions }),
    [isPresentation, isPartnerOrOwner, askConditions],
  );
  const TOTAL_STEPS = stepOrder.length;
  const LAST_STEP = stepOrder[stepOrder.length - 1];
  const stepPosition = stepOrder.indexOf(step);
  const displayStep = stepPosition >= 0 ? stepPosition + 1 : 1;
  const [reducedMotion, setReducedMotion] = useState(false);
  const [citySearch, setCitySearch] = useState("");
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [showChoice, setShowChoice] = useState(!startWizard);
  /**
   * PAY AND CONDITIONS (ORDER 224, the owner, 5 November 2026), on the last
   * step before the submit, in addition to the salary step: equal treatment
   * confirmed, an hourly range at or above the floor RecOS holds for the
   * trade, and the benefits. New payload keys, so withoutConditionAnswers
   * leaves them alone. The range is required when the client asked for a
   * candidate on the details (step 1 on /request, carried as ?svar=).
   */
  const [payBlock, setPayBlock] = useState<{ equalTreatment: boolean; from: string; to: string; benefits: Benefit[] }>({
    equalTreatment: false,
    from: "",
    to: "",
    benefits: [],
  });
  const [payTried, setPayTried] = useState(false);
  const [payFloors, setPayFloors] = useState<PayFloorRow[]>([]);
  const [storedAnswerMode, setStoredAnswerMode] = useState<AnswerMode | "">("");
  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(ANSWER_MODE_STORAGE_KEY);
      if (isAnswerMode(stored)) setStoredAnswerMode(stored);
    } catch {
      /* ignore */
    }
  }, []);
  const svarParam = searchParams.get("svar");
  // A client who reached the wizard without step 1 (an older link) is on the detailed form, so "detaljer";
  // a presentation's client, who is never asked pay up front, is not held to a range.
  const answerMode: AnswerMode = isAnswerMode(svarParam) ? svarParam : storedAnswerMode || (isPresentation ? "rolle" : "detaljer");
  const payTrade = tradeKeyForWizardIndustry(form.industry);
  useEffect(() => {
    if (!payTrade) {
      setPayFloors([]);
      return;
    }
    let cancelled = false;
    void fetchPayFloors(payTrade).then((rows) => {
      if (!cancelled) setPayFloors(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [payTrade]);
  const payFloor = payTrade ? selectPayFloor(payFloors, [form.workerType]) : null;
  const payProblem = checkPayConditions({
    answerMode,
    equalTreatmentConfirmed: payBlock.equalTreatment,
    payFrom: payBlock.from,
    payTo: answerMode === "rolle" && !payBlock.to.trim() ? payBlock.from : payBlock.to,
    payFloorAtSubmit: payFloor,
  });
  /** The pay block's keys for the save route; the e-mail routes never see them. */
  const payConditionPayload = () => {
    const from = parseKroner(payBlock.from);
    const to = payBlock.to.trim() ? parseKroner(payBlock.to) : answerMode === "rolle" ? from : null;
    return {
      sourceVariant: "detaljert" as const,
      answerMode,
      payFrom: from,
      payTo: to,
      payFloorAtSubmit: payFloor,
      equalTreatmentConfirmed: payBlock.equalTreatment,
      benefits: payBlock.benefits,
    };
  };
  const [showCheckFlow, setShowCheckFlow] = useState(false);
  const [choiceMode, setChoiceMode] = useState<"cards" | "check">("cards");
  const [partnerFlowVisible, setPartnerFlowVisible] = useState(false);
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerStatus, setPartnerStatus] = useState<"idle" | "submitting" | "verified" | "not_found" | "error">("idle");
  const [checkState, setCheckState] = useState<"idle" | "searching" | "result">("idle");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIndustry, setSelectedIndustry] = useState<string>("");
  const [roleQuery, setRoleQuery] = useState("");
  const [selectedCheckRole, setSelectedCheckRole] = useState("");
  const [isDesktopCheckFlow, setIsDesktopCheckFlow] = useState(false);
  const [searchMessageIndex, setSearchMessageIndex] = useState(0);
  /** The count /api/check-candidates returned, or null when it gave none. Never an invented number. */
  const [checkCount, setCheckCount] = useState<number | null>(null);
  const [showInstantPanel, setShowInstantPanel] = useState(false);
  const [pitchIndex, setPitchIndex] = useState(0);
  const [showOfferCards, setShowOfferCards] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifyStatus, setNotifyStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");

  const scrollToTop = () => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const list = ROLE_SKILLS[form.workerType.trim()] ?? [];
    setRequiredSkills((prev) => {
      if (list.length === 0) return [];
      return prev.filter((s) => list.includes(s));
    });
  }, [form.workerType]);

  const toggleSkill = useCallback((skill: string) => {
    setRequiredSkills((prev) => (prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(min-width: 768px)");
    const apply = () => setIsDesktopCheckFlow(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!token) return;
    void fetch(`/api/token-data/${token}`)
      .then((res) => res.json())
      .then((resp) => {
        if (!resp?.success || !resp?.data) {
          setTokenGate("error");
          return;
        }
        const row = resp.data as TokenData & { isPartner?: boolean; isOwner?: boolean; partnerCompanyName?: string };
        // The owner, 24 September 2026: a personalised presentation opens this
        // wizard directly, without the OTP step; everyone from the site keeps
        // it. The server decides whether the presentation's ticket is still
        // live (under 30 days, unused); an expired one is blocked like any
        // ticket without consent.
        const fromPresentation = row.presentationTicket === true;
        if (row.gdpr_consent !== true && !fromPresentation) {
          setTokenGate("blocked");
          return;
        }
        // Detecteaza partener existent sau owner ArbeidMatch
        const partnerOrOwner = row.isPartner === true || row.isOwner === true;
        const prefilled = partnerOrOwner || fromPresentation;
        // Only what the token really knows. Older tokens carry placeholders
        // ("To be completed", "Employer Request", "000000"), and the contact
        // step may only be skipped when company, name and phone are all known:
        // otherwise the client is thanked by a placeholder.
        const known = knownContactFromToken(row);
        const skipContactStep = prefilled && contactIsComplete(known);
        setIsPartnerOrOwner(skipContactStep);
        setIsPresentation(fromPresentation);

        // The industry and role chosen on /request reach every visitor's
        // wizard, not only a partner's (src/lib/request-carried-industry.ts).
        const carried = carriedIndustryAndRole(row.industry, row.role, INDUSTRY_OPTIONS, WORKER_TYPES_BY_INDUSTRY);
        if (carried.industry) {
          setForm((p) => ({
            ...p,
            industry: p.industry || carried.industry,
            workerType: p.industry ? p.workerType : carried.workerType,
          }));
        }

        if (prefilled) {
          // Pre-completeaza datele; sare peste step 0 doar cand contactul e complet.
          // A presentation's ticket knows the company, its org number and the
          // address we wrote to; the name and phone are asked on step 0.
          const companyToUse = known.companyName;

          setForm((p) => ({
            ...p,
            companyName: companyToUse.trim(),
            orgNumber: (row.org_number || "").trim(),
            contactEmail: (row.email || "").trim().toLowerCase(),
            contactFirstName: known.firstName,
            contactLastName: known.lastName,
            contactPhone: known.phoneDigits,
            // We sent them the presentation, so "how did you hear" is known and not asked.
            howDidYouHear: fromPresentation ? "presentation" : "partner",
          }));
          // Sar Step 0 - merg direct la step 1 (primul step real pentru parteneri)
          if (skipContactStep) setStep(1);
        }
        setTokenGate("ready");
      })
      .catch(() => {
        setTokenGate("error");
      });
  }, [token]);

  /**
   * The kind of firm and the service chosen on /request, from this address or,
   * on a reload or a reopened link in the same browser, from what this token
   * kept. Only allowed pairs are taken; the step asks again for anything else.
   */
  useEffect(() => {
    if (!token) return;
    let carried = readCarriedServiceChoice(searchParams.get("service"), searchParams.get("kind"));
    const presentationKind = presentationRequesterKind(searchParams, isPresentation);
    if (!carried.service && !carried.kind) {
      try {
        const raw = window.localStorage.getItem(serviceChoiceStorageKey(token));
        const stored = raw ? (JSON.parse(raw) as { service?: unknown; kind?: unknown }) : null;
        if (stored) carried = readCarriedServiceChoice(stored.service, stored.kind);
      } catch {
        /* storage blocked or unreadable: the step asks */
      }
    }
    if (!carried.service && !carried.kind) return;
    setForm((p) => ({
      ...p,
      requesterKind: presentationKind || p.requesterKind || carried.kind,
      hiringType: keepServiceIfAllowed(p.hiringType || carried.service, presentationKind || p.requesterKind || carried.kind || null),
    }));
  }, [token, searchParams, isPresentation]);

  useEffect(() => {
    if (!token || (!form.hiringType && !form.requesterKind)) return;
    try {
      window.localStorage.setItem(
        serviceChoiceStorageKey(token),
        JSON.stringify({ service: form.hiringType, kind: form.requesterKind }),
      );
    } catch {
      /* storage blocked: the choice still stands for this visit */
    }
  }, [token, form.hiringType, form.requesterKind]);

  useEffect(() => {
    if (startWizard) {
      setShowChoice(false);
      setShowCheckFlow(false);
    }
  }, [startWizard]);

  const goTo = (next: number) => {
    if (!stepOrder.includes(next) || animating) return;
    if (next > step) {
      trackEvent("wizard_step_complete", { step: step + 1 });
    }
    if (reducedMotion) {
      setStep(next);
      scrollToTop();
      return;
    }
    setAnimating(true);
    setTimeout(() => {
      setStep(next);
      setAnimating(false);
      scrollToTop();
    }, 250);
  };

  useEffect(() => {
    if (submitStatus === "success") {
      scrollToTop();
    }
  }, [submitStatus]);

  useEffect(() => {
    if (submitStatus === "success") {
      trackEvent("request_completed");
    }
  }, [submitStatus]);

  const toggleCert = (value: string) => {
    setForm((prev) => {
      const exists = prev.certification.includes(value);
      const nextCertifications = exists
        ? prev.certification.filter((item) => item !== value)
        : [...prev.certification, value];
      return {
        ...prev,
        certification: nextCertifications,
        certificationsOther: nextCertifications.includes("Other") ? prev.certificationsOther : "",
      };
    });
  };

  const filteredCities = useMemo(() => {
    const query = citySearch.trim().toLowerCase();
    if (!query) return CITY_OPTIONS;
    return CITY_OPTIONS.filter((city) => city.toLowerCase().includes(query));
  }, [citySearch]);

  const workerTypeOptions = useMemo(() => {
    if (!form.industry) return [];
    return WORKER_TYPES_BY_INDUSTRY[form.industry] || [];
  }, [form.industry]);

  const certificationOptions = useMemo(() => {
    if (!form.workerType) return [];
    return CERTIFICATIONS_BY_WORKER_TYPE[form.workerType] || ["None required"];
  }, [form.workerType]);

  /** What the client typed in the location field, when it is a usable place that is not yet chosen. */
  const typedPlace = useMemo(() => {
    const clean = normalizePlaceName(citySearch);
    if (!clean) return "";
    const value = listedPlace(clean, CITY_OPTIONS) ?? clean;
    return form.locations.some((item) => item.toLowerCase() === value.toLowerCase()) ? "" : value;
  }, [citySearch, form.locations]);

  /** Places the client chose that are not in the suggestion list: shown so he can see and remove them. */
  const customLocations = useMemo(
    () => form.locations.filter((item) => !listedPlace(item, CITY_OPTIONS)),
    [form.locations],
  );

  const addTypedPlace = () => {
    if (!typedPlace) return;
    setForm((prev) => {
      const nextLocations = addTypedLocation(prev.locations, citySearch, CITY_OPTIONS);
      return { ...prev, locations: nextLocations, city: nextLocations.join(", ") };
    });
    setCitySearch("");
    clearFieldError("locations");
  };

  const toggleLocation = (value: string) => {
    setForm((prev) => {
      const exists = prev.locations.includes(value);
      const nextLocations = exists ? prev.locations.filter((item) => item !== value) : [...prev.locations, value];
      return {
        ...prev,
        locations: nextLocations,
        city: nextLocations.join(", "),
      };
    });
    setFieldErrors((prev) => {
      if (!prev.locations) return prev;
      const next = { ...prev };
      delete next.locations;
      return next;
    });
  };

  const toggleItem = (field: "personalQualities" | "offerItems", value: string) => {
    setForm((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((item) => item !== value) : [...prev[field], value],
      };
    });
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const toggleDriverLicenseChip = (value: string) => {
    setForm((prev) => {
      if (value === NO_DRIVING_LICENSE_REQUIRED) {
        if (prev.driverLicenseSelections.includes(NO_DRIVING_LICENSE_REQUIRED)) {
          return { ...prev, driverLicenseSelections: [] };
        }
        return { ...prev, driverLicenseSelections: [NO_DRIVING_LICENSE_REQUIRED] };
      }
      const withoutNo = prev.driverLicenseSelections.filter((item) => item !== NO_DRIVING_LICENSE_REQUIRED);
      const exists = withoutNo.includes(value);
      return {
        ...prev,
        driverLicenseSelections: exists ? withoutNo.filter((item) => item !== value) : [...withoutNo, value],
      };
    });
  };

  // Only what the employer wrote or picked. A "No" on an optional question is not a requirement.
  const generatedNotes = useMemo(() => {
    const sections: string[] = [];
    if (form.jobSummary.trim()) sections.push("About the Position", form.jobSummary.trim(), "");
    const tasks = form.workTasks
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
      .filter(Boolean);
    sections.push("Work Tasks", ...tasks.map((item) => `- ${item}`), "");
    sections.push(
      "Requirements",
      `- Qualification: ${form.qualification}`,
      `- Driver license: ${
        form.driverLicenseSelections.length === 0
          ? "Not specified"
          : formatDriverLicenseForPayload(form.driverLicenseSelections)
      }`,
    );
    if (form.tradeCertificatePreferred === "Yes") sections.push("- Trade certificate preferred");
    if (form.customerCommunicationRequired === "Yes") sections.push("- Customer communication required");
    if (form.personalQualities.length > 0) {
      sections.push("", "Personal Qualities", ...form.personalQualities.map((item) => `- ${item}`));
    }
    if (form.offerItems.length > 0) {
      sections.push("", "We Offer", ...form.offerItems.map((item) => `- ${item}`));
    }
    if (form.additionalNotes.trim()) {
      sections.push("", "Additional Notes", form.additionalNotes.trim());
    }
    return sections.join("\n");
  }, [
    form.additionalNotes,
    form.driverLicenseSelections,
    form.offerItems,
    form.personalQualities,
    form.qualification,
    form.tradeCertificatePreferred,
    form.workTasks,
    form.customerCommunicationRequired,
    form.jobSummary,
  ]);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const tradeQuestions = useMemo(
    () => getTradeQuestions(form.industry, form.workerType),
    [form.industry, form.workerType],
  );

  /** The answers about the role as "Label: value" rows, in the words the ATS reads. */
  const roleDetailRows = useMemo(
    () =>
      buildRoleDetails({
        service: form.hiringType,
        industry: form.industry,
        position: form.workerType.trim(),
        answers: form.roleAnswers,
      }),
    [form.hiringType, form.industry, form.workerType, form.roleAnswers],
  );
  const roleDetailsBlock = useMemo(() => roleDetailsRequirementsBlock(roleDetailRows), [roleDetailRows]);

  /**
   * The summary block on the review. In English it is exactly the text that is
   * sent; in Norwegian it is the same answers read back in Norwegian, while the
   * text sent to the ATS (generatedNotes, roleDetailsBlock) stays English.
   */
  const reviewSummaryText = useMemo(() => {
    if (lang === "en") return roleDetailsBlock ? `${generatedNotes}\n\n${roleDetailsBlock}` : generatedNotes;
    const w = REQUEST_WORDS.no;
    const o = (v: string) => optionLabel("no", v);
    const sections: string[] = [];
    if (form.jobSummary.trim()) sections.push(w.notesAboutPosition, o(form.jobSummary.trim()), "");
    const tasks = form.workTasks
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
      .filter(Boolean);
    sections.push(w.notesWorkTasks, ...tasks.map((item) => `- ${item}`), "");
    sections.push(
      w.notesRequirements,
      `- ${w.notesQualification}: ${o(form.qualification)}`,
      `- ${w.notesDriverLicense}: ${
        form.driverLicenseSelections.length === 0
          ? w.notesNotSpecified
          : form.driverLicenseSelections.map(o).join(", ")
      }`,
    );
    if (form.tradeCertificatePreferred === "Yes") sections.push(`- ${w.notesTradeCertPreferred}`);
    if (form.customerCommunicationRequired === "Yes") sections.push(`- ${w.notesCustomerComm}`);
    if (form.personalQualities.length > 0) {
      sections.push("", w.notesPersonalQualities, ...form.personalQualities.map((item) => `- ${o(item)}`));
    }
    if (form.offerItems.length > 0) {
      sections.push("", w.notesWeOffer, ...form.offerItems.map((item) => `- ${o(item)}`));
    }
    if (form.additionalNotes.trim()) {
      sections.push("", w.notesAdditional, form.additionalNotes.trim());
    }
    if (roleDetailRows.length > 0) {
      sections.push(
        "",
        w.notesRoleDetails,
        ...roleDetailRows.map((row) => {
          const shown = roleDetailRowLabel("no", row);
          return `${shown.label}: ${shown.value}`;
        }),
      );
    }
    return sections.join("\n");
  }, [
    lang,
    generatedNotes,
    roleDetailsBlock,
    roleDetailRows,
    form.additionalNotes,
    form.driverLicenseSelections,
    form.offerItems,
    form.personalQualities,
    form.qualification,
    form.tradeCertificatePreferred,
    form.workTasks,
    form.customerCommunicationRequired,
    form.jobSummary,
  ]);

  /** The answers from the earlier steps, so the review shows the whole request. */
  const reviewRows = useMemo(() => {
    const rows: Array<{ label: string; value: string }> = [];
    const put = (label: string, value: string) => {
      const v = (value ?? "").trim();
      if (v) rows.push({ label, value: v });
    };
    const w = REQUEST_WORDS[lang];
    const o = (v: string) => optionLabel(lang, v);
    put(w.rowCompany, form.companyName);
    put(w.rowContact, `${form.contactFirstName} ${form.contactLastName}`);
    put(
      w.rowBusiness,
      form.requesterKind === "agency"
        ? w.businessAgency
        : form.requesterKind === "own_operation"
          ? w.businessOwn
          : "",
    );
    put(w.rowService, serviceLabel(w, form.hiringType));
    put(w.rowJobCategory, o(form.industry));
    put(w.rowPosition, positionLabel(lang, form.workerType));
    put(w.rowLocation, form.locations.join(", "));
    put(w.rowWorkers, String(form.candidates));
    // A staffing client was never asked the contract type; the service row says it.
    if (form.hiringType !== "staffing") put(w.rowEmploymentType, o(form.contractType));
    put(w.rowStart, form.startDateMode === "Immediate" ? o("Immediate") : form.startDate);
    // Rows a client was never asked are not shown back to him: pay and conditions
    // are asked for recruitment and sourcing only (24 September 2026).
    if (askConditions) put(
      form.salaryPeriod === "per hour" ? w.rowSalaryHour : w.rowSalaryMonth,
      [form.salaryMin.trim(), form.salaryMax.trim()].filter(Boolean).join(" - "),
    );
    if (askConditions) put(w.rowAccommodation, o(form.accommodation ?? ""));
    if (askConditions) put(w.rowLocalTravel, o(form.localTransport ?? ""));
    // The column stores company_covered / own_responsibility; a review that
    // prints the stored word back at the client is not a review.
    if (askConditions) put(
      w.rowInternationalTravel,
      form.internationalTransport === "company_covered"
        ? w.intlCovered
        : form.internationalTransport === "own_responsibility"
          ? w.intlOwn
          : (form.internationalTransport ?? ""),
    );
    return rows;
  }, [
    lang,
    askConditions,
    form.accommodation,
    form.candidates,
    form.companyName,
    form.contactFirstName,
    form.contactLastName,
    form.contractType,
    form.hiringType,
    form.requesterKind,
    form.industry,
    form.internationalTransport,
    form.localTransport,
    form.locations,
    form.salaryMax,
    form.salaryMin,
    form.salaryPeriod,
    form.startDate,
    form.startDateMode,
    form.workerType,
  ]);

  /**
   * Job advertising leaves this wizard for the advert flow, carrying what the
   * client already typed so he does not type it twice.
   */
  const advertHref = useMemo(() => {
    const params = new URLSearchParams();
    const add = (key: string, value: string) => {
      const v = value.replace(/\s+/g, " ").trim();
      if (v) params.set(key, v);
    };
    add("company", form.companyName);
    add("org", form.orgNumber);
    add("name", `${form.contactFirstName} ${form.contactLastName}`);
    add("email", form.contactEmail.toLowerCase());
    const digits = form.contactPhone.replace(/\D/g, "").slice(0, 15);
    if (digits) params.set("phone", `${form.contactPhonePrefix} ${digits}`);
    add("industry", form.industry);
    add("title", form.workerType);
    add("city", form.locations[0] ?? "");
    const query = params.toString();
    return query ? `${ADVERT_FORM_PATH}?${query}` : ADVERT_FORM_PATH;
  }, [
    form.companyName,
    form.orgNumber,
    form.contactFirstName,
    form.contactLastName,
    form.contactEmail,
    form.contactPhone,
    form.contactPhonePrefix,
    form.industry,
    form.workerType,
    form.locations,
  ]);

  const setRole = (patch: Partial<Omit<RoleAnswers, "trade" | "staffing" | "recruitment">>) => {
    setForm((p) => ({ ...p, roleAnswers: { ...p.roleAnswers, ...patch } }));
    for (const key of Object.keys(patch)) clearFieldError(key);
  };
  const setStaffing = (patch: Partial<RoleAnswers["staffing"]>) => {
    setForm((p) => ({ ...p, roleAnswers: { ...p.roleAnswers, staffing: { ...p.roleAnswers.staffing, ...patch } } }));
    for (const key of Object.keys(patch)) clearFieldError(key);
    if ("periodOpenEnded" in patch) clearFieldError("periodTo");
  };
  const setRecruitment = (patch: Partial<RoleAnswers["recruitment"]>) => {
    setForm((p) => ({ ...p, roleAnswers: { ...p.roleAnswers, recruitment: { ...p.roleAnswers.recruitment, ...patch } } }));
    for (const key of Object.keys(patch)) clearFieldError(key);
  };
  const pickTradeAnswer = (q: RoleQuestion, option: string) => {
    setForm((p) => {
      const current = p.roleAnswers.trade[q.id];
      let next: string | string[];
      if (q.kind === "multi") {
        const list = Array.isArray(current) ? current : [];
        next = list.includes(option) ? list.filter((o) => o !== option) : [...list, option];
      } else {
        next = current === option ? "" : option;
      }
      return { ...p, roleAnswers: { ...p.roleAnswers, trade: { ...p.roleAnswers.trade, [q.id]: next } } };
    });
    clearFieldError(tradeFieldKey(q.id));
  };

  const runStepValidation = (s: number) => {
    const invalid = collectWizardStepInvalid(s, form);
    const keys = WIZARD_STEP_FIELD_KEYS[s] ?? [];
    setFieldErrors((prev) => {
      const next = { ...prev };
      for (const k of keys) delete next[k];
      for (const k of invalid) next[k] = true;
      return next;
    });
    if (invalid.size > 0 && typeof document !== "undefined") {
      requestAnimationFrame(() => {
        const first = invalid.values().next().value as string | undefined;
        if (first) {
          document.querySelector(`[data-wizard-field="${first}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    }
    return invalid.size === 0;
  };

  const handleFormContinue = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (animating || isSubmitting) return;
    // Job advertising continues at /annonse/ny through the card's own button.
    if (step === 1 && form.hiringType === "advertising") return;
    if (!runStepValidation(step)) return;
    if (step !== LAST_STEP) {
      handleNext();
      return;
    }
    const payFields = payFieldErrors({ from: payBlock.from, to: payBlock.to, floor: payFloor });
    if (payProblem || payFields.from || payFields.to) {
      setPayTried(true);
      requestAnimationFrame(() => document.querySelector('[data-wizard-field="payConditions"]')?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
      return;
    }
    await performEmployerSubmit();
  };

  const handleNext = () => {
    const next = stepOrder[stepOrder.indexOf(step) + 1];
    if (next !== undefined) goTo(next);
  };

  const performEmployerSubmit = async () => {
    trackEvent("wizard_submitted");
    setSubmitError("");
    setSubmitNotice("");
    setSubmitStatus("idle");
    setIsSubmitting(true);

    const rotationPayload = rotationScheduleToPayloadFields(form.rotationSchedule);
    const isStaffing = form.hiringType === "staffing";
    const staffingHours = isStaffing ? parseHoursPerWeek(form.roleAnswers.staffing.hoursPerWeek) : null;
    const ppe = form.roleAnswers.staffing.ppeProvided;
    const ownTools = form.industry === "Construction" ? form.roleAnswers.trade.own_tools : undefined;

    // A presentation's client is never asked pay and conditions (the ATS asks
    // them per position afterwards); the form's defaults are not his answers.
    const askedConditions = askConditions;
    const fullPayload = {
      token,
      company: form.companyName.trim(),
      orgNumber: form.orgNumber.trim(),
      email: form.contactEmail.trim().toLowerCase(),
      full_name: `${form.contactFirstName.trim()} ${form.contactLastName.trim()}`.trim(),
      phonePrefix: form.contactPhonePrefix,
      phoneNumber: form.contactPhone.replace(/\D/g, "").slice(0, 15),
      phone: (() => {
        const digits = form.contactPhone.replace(/\D/g, "").slice(0, 15);
        return digits.length >= 6 ? `${form.contactPhonePrefix} ${digits}` : "";
      })(),
      job_summary: form.jobSummary,
      hiringType: form.hiringType,
      requesterKind: form.requesterKind,
      category: form.industry,
      position: form.workerType.trim(),
      positionOther: "",
      numberOfPositions: String(form.candidates),
      qualification: form.qualification,
      // The contact's role is not a certification; it travels in `requirements` below.
      certifications: form.tradeCertificatePreferred === "Yes" ? "Trade certificate preferred" : "",
      certificationsOther: form.certification.includes("Other") ? form.certificationsOther.trim() : "",
      experience: "",
      norwegianLevel: form.roleAnswers.norwegianLevel,
      englishLevel: form.roleAnswers.englishLevel,
      driverLicense: formatDriverLicenseForPayload(form.driverLicenseSelections),
      driverLicenseOther: "",
      dNumber: form.dNumberChoice,
      dNumberOther: "",
      // The role details go here as "Label: value" lines, where the ATS matching
      // reads them. Not into `notes`: the office letter prints notes as a value,
      // and label-shaped lines inside a value would confuse the intake parser.
      requirements: [
        generatedNotes,
        "",
        roleDetailsBlock || null,
        roleDetailsBlock ? "" : null,
        askedConditions ? `Rotation schedule: ${form.rotationSchedule}` : null,
        form.roleInCompany.trim() ? `Contact person's role: ${form.roleInCompany.trim()}` : "",
      ]
        .filter((line) => line !== null)
        .join("\n")
        .trim(),
      contractType: contractTypeForService(form.hiringType, form.contractType),
      salaryPeriod: form.salaryPeriod === "per hour" ? "Per hour" : "Per month",
      salaryMode: form.salaryMode,
      salary: `${form.salaryMin.trim()}-${form.salaryMax.trim()}`,
      salaryAmount: "",
      salaryFrom: form.salaryMin.trim(),
      salaryTo: form.salaryMax.trim(),
      // Staffing asks the hours per week; the row has columns for exactly that.
      hoursUnit: staffingHours !== null ? "per week" : "",
      hoursAmount: staffingHours !== null ? String(staffingHours) : "",
      overtime:
        form.overtime.toLowerCase() === "yes"
          ? true
          : form.overtime.toLowerCase() === "no"
            ? false
            : null,
      maxOvertimeHours: "",
      hasRotation: rotationPayload.hasRotation,
      rotationWeeksOn: rotationPayload.rotationWeeksOn,
      rotationWeeksOff: rotationPayload.rotationWeeksOff,
      internationalTravel: form.internationalTransport ?? "",
      localTravel: form.localTransport ?? "",
      localTravelOther: "",
      accommodation: form.accommodation ?? "",
      accommodationCost: form.accommodation === ACCOMMODATION_WE_HELP ? form.accommodationCost.trim() : "",
      accommodationOther: "",
      equipment:
        isStaffing && ppe === "Yes"
          ? "Protective equipment provided by the client"
          : isStaffing && ppe === "No"
            ? "Protective equipment not provided by the client"
            : "",
      equipmentOther: "",
      tools: ownTools === "Yes" ? "Own tools required" : ownTools === "No" ? "Own tools not required" : "",
      toolsOther: "",
      city: form.locations.join(", "),
      startDate: form.startDateMode === "Immediate" ? "Immediate" : form.startDate,
      startDateOther: "",
      howDidYouHear: form.howDidYouHear.trim(),
      // Their consent, kept with the answers in the row (form_answers), so it can be shown later.
      privacyAccepted: form.acceptPrivacy ? "Yes" : "",
      termsAccepted: form.acceptTerms ? "Yes" : "",
      socialMediaPlatform: form.howDidYouHear === "Social media" ? form.socialMediaPlatform : "",
      socialMediaOther: "",
      howDidYouHearOther: form.howDidYouHear === "Other" ? form.howDidYouHearOther : "",
      referralCompanyName:
        form.howDidYouHear === "Referral from another company" ? form.referralCompanyName.trim() : "",
      referralOrgNumber: "",
      referralEmail:
        form.howDidYouHear === "Referral from another company"
          ? form.referralEmail.trim().toLowerCase()
          : "",
      subscribe: form.subscribeUpdates ? "Yes - send me candidate updates" : "No",
      notes: generatedNotes,
      required_skills: requiredSkills,
      // The save route checks a staffing worksite's period from these (25 September 2026).
      roleAnswers: form.roleAnswers,
    };
    const payload = askedConditions ? fullPayload : withoutConditionAnswers(fullPayload);

    try {
      // The deck the request came from, when it came from one: the ATS reads
      // it back as form_answers.deck. Only the save route gets it; the save
      // route keeps it only for a presentation's ticket.
      const deckParam = (searchParams.get("deck") || "").trim();
      const deck = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(deckParam) ? deckParam : "";
      const saveRes = await fetch("/api/save-employer-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(deck ? { ...payload, deck } : payload), ...payConditionPayload() }),
      });
      if (!saveRes.ok) throw new Error("save-employer-request");
      const saveData = (await saveRes.json()) as { success?: boolean; referenceId?: string };
      if (saveData.success !== true) throw new Error("save-employer-request");
      const referenceId =
        typeof saveData.referenceId === "string" && saveData.referenceId.trim().length > 0
          ? saveData.referenceId.trim()
          : "";
      setSubmitSuccessFullName(realContactValue(payload.full_name));
      setSubmitSuccessReference(referenceId);

      try {
        // The reference goes in the letters too: the client and the office quote the same one.
        const emailRes = await fetch("/api/send-request-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // The raw answers go to the letter, which builds its "Role details"
          // section from them with our own labels. The row does not need them:
          // it has them as lines in `requirements`.
          // clientNote is the free-text field alone: the office copy prints it as
          // the client's note, never the full dump of answers in `notes`.
          body: JSON.stringify({
            ...payload,
            referenceId,
            roleAnswers: form.roleAnswers,
            clientNote: form.additionalNotes.trim(),
          }),
        });
        if (!emailRes.ok) {
          throw new Error("send-request-email");
        }
      } catch {
        setSubmitNotice(t.submitNoticeEmail);
      }

      await fetch(`/api/verify-token?token=${token}`, { method: "DELETE" }).catch(() => null);
      try {
        window.localStorage.removeItem(serviceChoiceStorageKey(token));
      } catch {
        /* nothing kept */
      }
      setSubmitStatus("success");
    } catch {
      setSubmitStatus("error");
      setSubmitError(t.submitError);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (checkState !== "searching") return;
    const interval = setInterval(() => {
      setSearchMessageIndex((prev) => (prev + 1) % SEARCH_MESSAGES.length);
    }, 1000);
    return () => clearInterval(interval);
  }, [checkState, SEARCH_MESSAGES.length]);

  const runCandidateSearch = async (roleInput?: string) => {
    const role = (roleInput ?? searchTerm).trim();
    if (role.length < 2) return;
    trackEvent("check_role_selected", { role, industry: selectedIndustry || "unknown" });
    if (roleInput !== undefined) setSearchTerm(roleInput);
    setCheckState("searching");
    setSearchMessageIndex(0);
    setShowInstantPanel(false);
    setPitchIndex(0);
    setShowOfferCards(false);
    setSelectedOffer("");
    setNotifyEmail("");
    setNotifyStatus("idle");
    const waitMs = reducedMotion ? 2000 : 10000;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    // The number shown is the one the database gave, or none at all. It used to
    // be made up from the letters of the role (hash % 36 + 12), whatever the
    // answer was. The route answers 0 when it cannot count as well as when it
    // counts nobody, so 0 is shown as no number rather than as "0 candidates".
    try {
      const res = await fetch(`/api/check-candidates?role=${encodeURIComponent(role)}`);
      const body = res.ok ? ((await res.json()) as { count?: unknown }) : null;
      const count = typeof body?.count === "number" && Number.isFinite(body.count) ? Math.floor(body.count) : 0;
      setCheckCount(count > 0 ? count : null);
    } catch {
      setCheckCount(null);
    } finally {
      setCheckState("result");
    }
  };

  const pitchMessages = useMemo(
    () => [
      checkCount !== null
        ? `${checkCount} ${checkCount === 1 ? "candidate" : "candidates"} in our database match ${searchTerm.trim()}.`
        : `We match ${searchTerm.trim()} candidates by trade, experience and location once we have your request.`,
      "Each profile includes trade certifications, work history, and availability status.",
      "Our matching system filters by location, language, and employer requirements.",
      "ArbeidMatch has placed candidates across Norway in construction, logistics, and industry.",
      "For a professional hire, the right match requires more than just availability.",
    ],
    [checkCount, searchTerm],
  );

  useEffect(() => {
    if (checkState !== "result") return;
    trackEvent("check_result_shown", { role: searchTerm.trim(), count: checkCount ?? 0, has_count: checkCount !== null });
    if (reducedMotion) {
      setPitchIndex(pitchMessages.length - 1);
      setShowOfferCards(true);
      return;
    }
    setPitchIndex(0);
    setShowOfferCards(false);
    const interval = setInterval(() => {
      setPitchIndex((prev) => {
        if (prev >= pitchMessages.length - 1) {
          clearInterval(interval);
          setShowOfferCards(true);
          return prev;
        }
        return prev + 1;
      });
    }, 2300);
    return () => clearInterval(interval);
  }, [checkState, reducedMotion, pitchMessages.length]);

  const submitFeatureWaitlist = async () => {
    if (!notifyEmail.includes("@") || !selectedOffer) return;
    setNotifyStatus("submitting");
    try {
      const response = await fetch("/api/feature-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: notifyEmail.trim().toLowerCase(),
          feature: `pricing-${selectedOffer}`,
          consent: true,
        }),
      });
      setNotifyStatus(response.ok ? "success" : "error");
    } catch {
      setNotifyStatus("error");
    }
  };

  const verifyPartner = async () => {
    if (!partnerEmail.includes("@") || !token) return;
    setPartnerStatus("submitting");
    try {
      const response = await fetch("/api/verify-partner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: partnerEmail.trim().toLowerCase(), token }),
      });
      const data = (await response.json()) as { verified?: boolean };
      if (response.ok && data.verified) {
        setPartnerStatus("verified");
        return;
      }
      setPartnerStatus("not_found");
    } catch {
      setPartnerStatus("error");
    }
  };

  const filteredRoles = useMemo(() => {
    if (!selectedIndustry) return [];
    const group = CHECK_ROLE_GROUPS.find((item) => item.industry === selectedIndustry);
    if (!group) return [];
    const query = roleQuery.trim().toLowerCase();
    if (!query) return group.roles.slice(0, 8);
    const startsWith = group.roles.filter((role) => role.toLowerCase().startsWith(query));
    const contains = group.roles.filter(
      (role) => role.toLowerCase().includes(query) && !role.toLowerCase().startsWith(query),
    );
    return [...startsWith, ...contains].slice(0, 8);
  }, [roleQuery, selectedIndustry]);

  if (submitStatus === "success") {
    const displayName = submitSuccessFullName.trim();
    const successAnimationStyle = reducedMotion
      ? undefined
      : ({ animation: "successFadeIn 0.4s ease forwards", opacity: 0 } as const);

    return (
      <section lang={langAttr} className="min-h-screen bg-[#0D1B2A] px-4 py-10">
        <div className="mx-auto flex min-h-[80vh] w-full max-w-lg flex-col items-center justify-center text-center">
          <div className="w-full space-y-4" style={successAnimationStyle}>
            <div className="mx-auto h-[2px] w-[48px] bg-[#C9A84C]" />
            <h1 className="text-[1.75rem] font-bold tracking-[-0.02em] text-white sm:text-[2rem]">
              {displayName ? fill(t.thankYouNamed, { name: displayName }) : t.thankYou}
            </h1>
            <p className="text-base text-[rgba(255,255,255,0.82)]">{DETAILED_OFFER_NOTE}</p>
            {submitSuccessReference ? (
              <p className="text-sm font-medium text-[#C9A84C]">{fill(t.yourReference, { ref: submitSuccessReference })}</p>
            ) : null}
            {respondSpan ? (
              <p className="text-sm text-[rgba(255,255,255,0.7)]">
                {fill(t.respondTime, { span: respondSpan })}
              </p>
            ) : null}
            {submitNotice ? <p className="text-xs text-amber-300">{submitNotice}</p> : null}
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex min-h-[40px] items-center justify-center rounded-[10px] border border-[rgba(201,168,76,0.35)] px-5 py-2 text-sm font-semibold text-[#C9A84C] transition-colors hover:border-[#C9A84C] hover:bg-[rgba(201,168,76,0.08)]"
              >
                {t.backHome}
              </Link>
            </div>
          </div>
        </div>
        <style jsx>{`
          @keyframes successFadeIn {
            from {
              opacity: 0;
            }
            to {
              opacity: 1;
            }
          }
        `}</style>
      </section>
    );
  }

  if (!startWizard) {
    return (
      <section className="min-h-dvh bg-[#0D1B2A] px-4 py-16 text-white">
        <div className="mx-auto max-w-lg rounded-2xl border border-[rgba(201,168,76,0.15)] bg-[rgba(255,255,255,0.03)] px-8 py-10 text-center">
          <p className="text-lg text-[rgba(255,255,255,0.85)]">Please start your request from our website.</p>
          <Link
            href="/request"
            className="mt-8 inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#C9A84C] px-8 py-3 text-sm font-bold text-[#0D1B2A] transition-colors hover:bg-[#b8953f]"
          >
            Start here
          </Link>
        </div>
      </section>
    );
  }

  if (!showChoice && tokenGate === "loading") {
    return (
      <section lang={langAttr} className="min-h-dvh bg-[#0D1B2A] px-4 py-20 text-center text-white">
        <p className="text-[rgba(255,255,255,0.65)]">{t.loading}</p>
      </section>
    );
  }

  if (!showChoice && tokenGate === "blocked") {
    return (
      <section lang={langAttr} className="min-h-dvh bg-[#0D1B2A] px-4 py-16 text-white">
        <div className="mx-auto max-w-lg rounded-2xl border border-[rgba(201,168,76,0.15)] bg-[rgba(255,255,255,0.03)] px-8 py-10 text-center">
          <div className="mx-auto h-[2px] w-10 bg-[#C9A84C]" aria-hidden />
          <p className="mt-6 text-lg font-medium text-white">{t.blockedMessage}</p>
          <Link
            href="/request"
            className="mt-8 inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#C9A84C] px-8 py-3 text-sm font-bold text-[#0D1B2A] transition-colors hover:bg-[#b8953f]"
          >
            {t.blockedLink}
          </Link>
        </div>
      </section>
    );
  }

  if (!showChoice && tokenGate === "error") {
    return (
      <section lang={langAttr} className="min-h-dvh bg-[#0D1B2A] px-4 py-16 text-white">
        <div className="mx-auto max-w-lg rounded-2xl border border-[rgba(201,168,76,0.15)] bg-[rgba(255,255,255,0.03)] px-8 py-10 text-center">
          <p className="text-lg text-[rgba(255,255,255,0.85)]">{t.errorMessage}</p>
          <Link
            href="/request"
            className="mt-8 inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[rgba(201,168,76,0.35)] px-8 py-3 text-sm font-semibold text-white transition-colors hover:border-[#C9A84C]"
          >
            {t.errorLink}
          </Link>
        </div>
      </section>
    );
  }

  if (showChoice) {
    return (
      <div className="min-h-dvh bg-[#0a0f18] px-4 py-10 text-white md:px-6">
        <div className="mx-auto w-full max-w-[980px]">
          {!showCheckFlow ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-[20px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-9 transition-colors hover:border-[rgba(201,168,76,0.45)]">
                <Star className="mb-5 h-9 w-9 text-[#C9A84C]" />
                <h2 className="text-2xl font-bold">I am an ArbeidMatch Partner</h2>
                <p className="mt-3 text-sm text-white/65">
                  Existing partners get priority access and dedicated support.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPartnerFlowVisible(true);
                    setPartnerStatus("idle");
                  }}
                  className="mt-6 rounded-[12px] bg-[#C9A84C] px-5 py-3 text-sm font-bold text-[#0D1B2A]"
                >
                  Continue as partner
                </button>
              </div>
              <div className="rounded-[20px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-9 transition-colors hover:border-[rgba(201,168,76,0.45)]">
                <svg className="mb-5 h-9 w-9 text-[#C9A84C]" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M7 3h7l5 5v13H7V3Z" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M14 3v5h5M10 12h6M10 16h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <h2 className="text-2xl font-bold">I know what I need</h2>
                <p className="mt-3 text-sm text-white/65">
                  Submit your full candidate requirements directly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    trackEvent("choice_start_request");
                    setShowChoice(false);
                  }}
                  className="mt-6 rounded-[12px] bg-[#C9A84C] px-5 py-3 text-sm font-bold text-[#0D1B2A]"
                >
                  Start request
                </button>
              </div>
              <div className="rounded-[20px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-9 transition-colors hover:border-[rgba(201,168,76,0.45)]">
                <svg className="mb-5 h-9 w-9 text-[#C9A84C]" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
                  <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <h2 className="text-2xl font-bold">Check availability first</h2>
                <p className="mt-3 text-sm text-white/65">
                  See how many candidates we have for a specific role.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    trackEvent("choice_check_availability");
                    setShowCheckFlow(true);
                    setChoiceMode("check");
                  }}
                  className="mt-6 rounded-[12px] bg-[#C9A84C] px-5 py-3 text-sm font-bold text-[#0D1B2A]"
                >
                  Check now
                </button>
              </div>
              {false && partnerFlowVisible && (
                <div className="md:col-span-3 rounded-[20px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-9">
                  <p className="text-sm font-semibold text-white">Enter your company email</p>
                  <div className="mt-3 flex flex-col gap-3 md:flex-row">
                    <input
                      type="email"
                      value={partnerEmail}
                      onChange={(event) => setPartnerEmail(event.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded-[12px] border border-[rgba(201,168,76,0.6)] bg-[#0D1B2A] px-4 py-3 text-sm text-white placeholder:text-white/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void verifyPartner()}
                      disabled={partnerStatus === "submitting" || !partnerEmail.includes("@")}
                      className="rounded-[12px] bg-[#C9A84C] px-5 py-3 text-sm font-bold text-[#0D1B2A] disabled:opacity-60"
                    >
                      {partnerStatus === "submitting" ? "Verifying..." : "Verify partnership"}
                    </button>
                  </div>
                  {partnerStatus === "verified" && (
                    <p className="mt-4 text-sm text-[#C9A84C]">
                      Partner verified. You can continue filling in your request below.
                    </p>
                  )}
                  {partnerStatus === "not_found" && (
                    <p className="mt-4 text-sm text-white/75">
                      We could not find a partner account for this email.{" "}
                      <Link href="/contact" className="text-[#C9A84C] underline">
                        Contact us
                      </Link>{" "}
                      to become a partner.
                    </p>
                  )}
                  {partnerStatus === "error" && (
                    <p className="mt-4 text-sm text-red-300">Could not verify partnership right now. Please try again.</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[20px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-9">
              {checkState === "idle" && (
                <>
                  <h2 className="text-2xl font-bold">What role are you looking for?</h2>
                  {!selectedIndustry ? (
                    <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
                      {CHECK_ROLE_GROUPS.map(({ industry, icon: Icon }) => (
                        <button
                          key={industry}
                          type="button"
                          onClick={() => {
                            setSelectedIndustry(industry);
                            setRoleQuery("");
                            setSelectedCheckRole("");
                          }}
                          className={`cursor-pointer rounded-[12px] border bg-[rgba(255,255,255,0.04)] px-5 py-4 text-left transition-all duration-200 ease-in-out hover:border-[rgba(201,168,76,0.45)] hover:bg-[rgba(255,255,255,0.07)] ${
                            selectedIndustry === industry
                              ? "border-[#C9A84C] bg-[rgba(201,168,76,0.08)]"
                              : "border-[rgba(201,168,76,0.2)]"
                          }`}
                        >
                          <Icon className="mb-2 h-5 w-5 text-[#C9A84C]" />
                          <p className="text-sm font-semibold text-white">{industry}</p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#C9A84C] bg-[rgba(201,168,76,0.08)] px-3 py-1 text-xs font-semibold text-[#C9A84C]">
                        <span>{selectedIndustry}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedIndustry("");
                            setRoleQuery("");
                            setSelectedCheckRole("");
                          }}
                          className="inline-flex items-center justify-center text-[#C9A84C]"
                          aria-label="Clear selected industry"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {isDesktopCheckFlow && selectedCheckRole ? (
                        <div className="mt-4">
                          <div className="flex justify-center">
                            <span className="inline-flex rounded-[20px] border border-[#C9A84C] bg-[rgba(201,168,76,0.12)] px-[18px] py-[10px] text-[14px] text-[#C9A84C]">
                              {selectedCheckRole}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void runCandidateSearch(selectedCheckRole)}
                            className="mx-auto mt-4 block rounded-[12px] bg-[#C9A84C] px-5 py-3 text-sm font-bold text-[#0D1B2A]"
                          >
                            Check availability
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="mt-2 text-[13px] text-white/55">Type to search or select from the list</p>
                          <input
                            value={roleQuery}
                            onChange={(event) => setRoleQuery(event.target.value)}
                            placeholder="Search for a role..."
                            className="mt-4 w-full rounded-[12px] border border-[rgba(201,168,76,0.6)] bg-[#0D1B2A] px-4 py-3 text-sm text-white placeholder:text-white/60 focus:outline-none"
                          />
                          {filteredRoles.length > 0 ? (
                            <div className="mt-4 flex flex-wrap gap-[10px]">
                              {filteredRoles.map((role) => (
                                <button
                                  key={role}
                                  type="button"
                                  onClick={() => {
                                    if (isDesktopCheckFlow) {
                                      setSelectedCheckRole(role);
                                      setRoleQuery(role);
                                      return;
                                    }
                                    void runCandidateSearch(role);
                                  }}
                                  className={`inline-flex cursor-pointer rounded-[20px] border px-[18px] py-[10px] text-[14px] transition-all duration-200 ease-in-out ${
                                    selectedCheckRole === role
                                      ? "border-[#C9A84C] bg-[rgba(201,168,76,0.12)] text-[#C9A84C]"
                                      : "border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] text-[rgba(255,255,255,0.8)] hover:border-[rgba(201,168,76,0.45)] hover:bg-[rgba(255,255,255,0.08)] hover:text-white"
                                  }`}
                                >
                                  {role}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-4 text-sm text-white/55">No roles found. Try a different search.</p>
                          )}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
              {checkState === "searching" && (
                <div className="flex flex-col items-center py-10 text-center">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C9A84C]">Searching for</p>
                  <p className="mb-6 mt-1 text-[1.1rem] font-bold text-white">{searchTerm}</p>
                  <span className={`h-12 w-12 rounded-full border-[3px] border-[rgba(201,168,76,0.2)] border-t-[#C9A84C] ${reducedMotion ? "" : "animate-[spin_1s_linear_infinite]"}`} />
                  <p className="mt-5 text-sm text-[rgba(255,255,255,0.7)]">{SEARCH_MESSAGES[searchMessageIndex]}</p>
                  <div className="mx-auto mt-5 h-px w-[120px] bg-[rgba(201,168,76,0.1)]" />
                  <p className="mt-5 text-center text-[12px] text-white/55">This search takes a moment.</p>
                  <button
                    type="button"
                    onClick={() => {
                      trackEvent("upsell_instant_results_click");
                      setShowInstantPanel(true);
                    }}
                    className="mt-2 cursor-pointer text-[13px] font-semibold text-[#C9A84C] underline"
                  >
                    Get instant results
                  </button>
                  {showInstantPanel && (
                    <div className="relative mt-4 w-full rounded-[16px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-5 text-left">
                      <button
                        type="button"
                        onClick={() => setShowInstantPanel(false)}
                        className="absolute right-4 top-4 text-white/60"
                        aria-label="Close instant search panel"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      <p className="text-[15px] font-bold text-white">Instant candidate search</p>
                      <p className="mt-2 text-sm leading-relaxed text-white/70">
                        Instant search is available for ArbeidMatch partners and Premium members. Partners get priority access to our full candidate database with real-time results.
                      </p>
                      <div className="mt-4 flex gap-3">
                        <Link
                          href="/contact"
                          className="rounded-[10px] bg-[#C9A84C] px-4 py-2 text-xs font-semibold text-[#0D1B2A]"
                        >
                          Become a Partner
                        </Link>
                        <Link
                          href="/premium"
                          className="rounded-[10px] border border-[rgba(201,168,76,0.35)] px-4 py-2 text-xs font-semibold text-white"
                        >
                          Upgrade to Premium
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {checkState === "result" && (
                <div className="text-center">
                  {checkCount !== null ? (
                    <>
                      <p className="text-[3rem] font-extrabold text-[#C9A84C]">{checkCount}</p>
                      <p className="mt-1 text-sm text-white/65">
                        {checkCount === 1 ? "candidate" : "candidates"} registered for {searchTerm.trim()}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[1.25rem] font-bold text-white">{searchTerm.trim()}</p>
                      <p className="mt-1 text-sm text-white/65">
                        Tell us what the role needs and we will come back to you with the candidates who fit.
                      </p>
                    </>
                  )}
                  {reducedMotion ? (
                    <div className="mt-3 space-y-2">
                      {pitchMessages.map((message) => (
                        <p key={message} className="text-sm text-white/75">
                          {message}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p key={pitchMessages[pitchIndex]} className="mt-3 animate-[fadeMsg_2.3s_ease-in-out] text-sm text-white/75">
                      {pitchMessages[pitchIndex]}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setCheckState("idle");
                      setSearchTerm("");
                      setCheckCount(null);
                    }}
                    className="mx-auto mt-4 block cursor-pointer text-center text-[13px] text-white/55 transition-colors hover:text-[rgba(255,255,255,0.7)]"
                  >
                    Search another role
                  </button>
                  {showOfferCards && (
                    <>
                      <div className="mx-auto mt-6 h-px w-[200px] bg-[rgba(201,168,76,0.1)]" />
                      <p className="mt-6 text-center text-[1.1rem] font-bold text-white">Ready to move forward?</p>
                      <div className="mt-6 grid grid-cols-1 gap-3 text-left md:grid-cols-2">
                        <div className="rounded-[16px] border border-[rgba(201,168,76,0.15)] bg-[rgba(255,255,255,0.04)] p-6 animate-[panelIn_.3s_ease]">
                          <p className="text-base font-bold text-[#C9A84C]">Become a Partner</p>
                          <p className="mt-2 text-sm text-white/70">Full database access, priority matching, dedicated account manager.</p>
                          <Link
                            href="/contact"
                            onClick={() => trackEvent("pricing_partner_click")}
                            className="mt-4 inline-block rounded-[10px] bg-[#C9A84C] px-4 py-2 text-xs font-semibold text-[#0D1B2A]"
                          >
                            Get in touch
                          </Link>
                        </div>
                        <div className="rounded-[16px] border border-[rgba(201,168,76,0.15)] bg-[rgba(255,255,255,0.04)] p-6 animate-[panelIn_.3s_ease]">
                          <p className="text-base font-bold text-white">Premium Subscription</p>
                          <p className="mt-2 text-sm text-white/70">Monthly access to candidate search and priority placement.</p>
                          <button
                            type="button"
                            onClick={() => {
                              trackEvent("pricing_premium_click");
                              setSelectedOffer("premium-subscription");
                              setNotifyStatus("idle");
                            }}
                            className="mt-4 rounded-[10px] border border-[rgba(201,168,76,0.35)] px-4 py-2 text-xs font-semibold text-white"
                          >
                            Coming soon
                          </button>
                        </div>
                        <div className="rounded-[16px] border border-[rgba(201,168,76,0.15)] bg-[rgba(255,255,255,0.04)] p-6 animate-[panelIn_.3s_ease]">
                          {earlyProfiles ? (
                            <span className="inline-flex rounded-[20px] border border-[rgba(201,168,76,0.3)] bg-[rgba(201,168,76,0.12)] px-3 py-1 text-xs text-[#C9A84C]">
                              {earlyProfiles} NOK early bird
                            </span>
                          ) : null}
                          <p className="mt-3 text-base font-bold text-white">Candidate Profiles</p>
                          <p className="mt-2 text-sm text-white/70">Receive a curated presentation of selected candidates for your role.</p>
                          <button
                            type="button"
                            onClick={() => {
                              trackEvent("pricing_profiles_click", { price: earlyProfiles ? `${num(numbers, "early_bird_profiles_nok")} NOK` : "" });
                              setSelectedOffer("candidate-profiles");
                              setNotifyStatus("idle");
                            }}
                            className="mt-4 rounded-[10px] border border-[rgba(201,168,76,0.35)] px-4 py-2 text-xs font-semibold text-white"
                          >
                            Get profiles
                          </button>
                        </div>
                        <div className="rounded-[16px] border border-[rgba(201,168,76,0.15)] bg-[rgba(255,255,255,0.04)] p-6 animate-[panelIn_.3s_ease]">
                          {earlyHire ? (
                            <span className="inline-flex rounded-[20px] border border-[rgba(201,168,76,0.3)] bg-[rgba(201,168,76,0.12)] px-3 py-1 text-xs text-[#C9A84C]">
                              {earlyHire} NOK early bird
                            </span>
                          ) : null}
                          <p className="mt-3 text-base font-bold text-white">Hire through ArbeidMatch</p>
                          <p className="mt-2 text-sm text-white/70">Pay only when you hire. We handle sourcing, screening, and presentation.</p>
                          <button
                            type="button"
                            onClick={() => {
                              trackEvent("pricing_hire_click", { price: earlyHire ? `${num(numbers, "early_bird_hire_nok")} NOK` : "" });
                              setSelectedOffer("hire-through-arbeidmatch");
                              setNotifyStatus("idle");
                            }}
                            className="mt-4 rounded-[10px] border border-[rgba(201,168,76,0.35)] px-4 py-2 text-xs font-semibold text-white"
                          >
                            Start hiring
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                  {selectedOffer && showOfferCards && (
                    <div className="mt-5 rounded-[16px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-5 text-left animate-[panelIn_.3s_ease]">
                      <p className="text-sm text-white/75">
                        This feature is in development. Leave your email and we will notify you when it becomes available.
                      </p>
                      <div className="mt-3 flex flex-col gap-2 md:flex-row">
                        <input
                          type="email"
                          value={notifyEmail}
                          onChange={(event) => setNotifyEmail(event.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-[10px] border border-[rgba(201,168,76,0.35)] bg-[#0D1B2A] px-3 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={submitFeatureWaitlist}
                          disabled={notifyStatus === "submitting" || !notifyEmail.includes("@")}
                          className="rounded-[10px] bg-[#C9A84C] px-4 py-2 text-sm font-semibold text-[#0D1B2A] disabled:opacity-60"
                        >
                          {notifyStatus === "submitting" ? "Sending..." : "Notify me"}
                        </button>
                      </div>
                      {notifyStatus === "success" && (
                        <p className="mt-3 text-sm text-[#C9A84C]">✓ You are on the list. We will be in touch.</p>
                      )}
                      {notifyStatus === "error" && (
                        <p className="mt-3 text-sm text-red-300">Could not save your request. Please try again.</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div lang={langAttr} className="min-h-dvh bg-[#0a0f18] text-white">
      <header className="fixed inset-x-0 top-0 z-30 flex flex-col bg-[rgba(10,15,24,0.95)] backdrop-blur-[12px]">
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-4 md:h-16 md:px-6">
          <p className="text-base font-bold">
            <span className="text-[#C9A84C]">Arbeid</span>Match
          </p>
          <p className="text-right text-xs font-semibold tabular-nums text-white/60">
            Step {displayStep} of {TOTAL_STEPS}
          </p>
        </div>
        <div className="w-full bg-white/10 h-1" aria-hidden>
          <div
            className={`h-1 bg-[#C9A84C] ${reducedMotion ? "transition-none" : "transition-all duration-500"}`}
            style={{ width: `${(displayStep / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </header>

      <main className="flex min-h-dvh items-center justify-center px-4 pt-[84px] md:px-6 md:pt-[92px]">
        <form onSubmit={handleFormContinue} className="w-full max-w-[560px]">
          <input type="hidden" value={token} name="token" />
          <div
            key={step}
            className={`relative overflow-hidden rounded-[24px] border border-[rgba(201,168,76,0.15)] bg-white/[0.03] px-5 py-6 md:px-9 md:py-10 ${
              animating ? "card-exit" : "card-enter"
            }`}
            style={reducedMotion ? { opacity: 1, transform: "translateY(0)" } : undefined}
          >
            <div className="absolute left-[10%] right-[10%] top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(201,168,76,0.5),transparent)]" />

            {/* Step 0 - Company and contact: skip pentru parteneri/owner */}
            {step === 0 && !isPartnerOrOwner && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.step0Title}</h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div data-wizard-field="companyName">
                    <input
                      className={wizardInputClass(!!fieldErrors.companyName)}
                      value={form.companyName}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, companyName: e.target.value }));
                        clearFieldError("companyName");
                      }}
                      placeholder={t.phCompanyName}
                    />
                    {fieldErrors.companyName ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  <div data-wizard-field="orgNumber">
                    <input
                      className={wizardInputClass(!!fieldErrors.orgNumber)}
                      value={form.orgNumber}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, orgNumber: e.target.value }));
                        clearFieldError("orgNumber");
                      }}
                      placeholder={t.phOrgNumber}
                    />
                    {fieldErrors.orgNumber ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  <div data-wizard-field="contactFirstName">
                    <input
                      className={wizardInputClass(!!fieldErrors.contactFirstName)}
                      value={form.contactFirstName}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, contactFirstName: e.target.value }));
                        clearFieldError("contactFirstName");
                      }}
                      placeholder={t.phFirstName}
                    />
                    {fieldErrors.contactFirstName ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  <div data-wizard-field="contactLastName">
                    <input
                      className={wizardInputClass(!!fieldErrors.contactLastName)}
                      value={form.contactLastName}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, contactLastName: e.target.value }));
                        clearFieldError("contactLastName");
                      }}
                      placeholder={t.phLastName}
                    />
                    {fieldErrors.contactLastName ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  <div>
                    <input
                      className={wizardInputClass(false)}
                      value={form.roleInCompany}
                      onChange={(e) => setForm((p) => ({ ...p, roleInCompany: e.target.value }))}
                      placeholder={t.phRoleInCompany}
                    />
                  </div>
                  {/* Full width on desktop: in half a row the number lost its first digit. */}
                  <div className="md:col-span-2" data-wizard-field="contactPhone">
                    <div
                      className={wizardGroupShell(
                        !!fieldErrors.contactPhone,
                        "flex flex-row flex-nowrap items-stretch gap-2",
                      )}
                    >
                      <select
                        aria-label={t.ariaPhoneCountryCode}
                        value={form.contactPhonePrefix}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, contactPhonePrefix: e.target.value }));
                          clearFieldError("contactPhone");
                        }}
                        className="shrink-0 rounded-[12px] border border-white/10 bg-white/[0.05] px-2 py-3 text-sm text-white focus:outline-none focus:border-2 focus:border-[#C9A84C] w-[min(118px,32vw)] min-h-[44px] max-w-[120px]"
                      >
                        {PHONE_PREFIX_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-[#0D1B2A] text-white">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        className={`min-w-0 flex-1 ${wizardInputClass(false)}`}
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={15}
                        value={form.contactPhone}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 15);
                          setForm((p) => ({ ...p, contactPhone: digits }));
                          clearFieldError("contactPhone");
                        }}
                        placeholder={t.phPhone}
                      />
                    </div>
                    {fieldErrors.contactPhone ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  <div className="md:col-span-2" data-wizard-field="contactEmail">
                    <input
                      className={wizardInputClass(!!fieldErrors.contactEmail, "md:col-span-2")}
                      type="email"
                      value={form.contactEmail}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, contactEmail: e.target.value }));
                        clearFieldError("contactEmail");
                      }}
                      placeholder={t.phEmail}
                    />
                    {fieldErrors.contactEmail ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                </div>
                {/* Everyone confirms having read the privacy notice, and accepts the terms, where they type their
                    personal details, and cannot continue without both (the owner,
                    25 September 2026). */}
                {(
                  <div className="space-y-3 border-t border-white/10 pt-5">
                    <div data-wizard-field="acceptPrivacy">
                      <label className="flex cursor-pointer items-start gap-3 text-sm text-white/85">
                        <input
                          type="checkbox"
                          checked={form.acceptPrivacy}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, acceptPrivacy: e.target.checked }));
                            clearFieldError("acceptPrivacy");
                          }}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-white/30 text-[#C9A84C] focus:ring-[#C9A84C]"
                        />
                        <span>
                          {/* An acknowledgement, not an acceptance (legal review, 25 September 2026);
                              the field and what is stored (privacyAccepted) stay as they were. */}
                          {t.privacyConfirmBefore}{" "}
                          <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-[#C9A84C] underline underline-offset-2 hover:text-[#dfc06a]">
                            {t.privacyNoticeLink}
                          </a>
                          .
                        </span>
                      </label>
                      {fieldErrors.acceptPrivacy ? <p className={fieldErrorTextClass}>{t.privacyError}</p> : null}
                    </div>
                    <div data-wizard-field="acceptTerms">
                      <label className="flex cursor-pointer items-start gap-3 text-sm text-white/85">
                        <input
                          type="checkbox"
                          checked={form.acceptTerms}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, acceptTerms: e.target.checked }));
                            clearFieldError("acceptTerms");
                          }}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-white/30 text-[#C9A84C] focus:ring-[#C9A84C]"
                        />
                        <span>
                          {t.termsBefore}{" "}
                          <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-[#C9A84C] underline underline-offset-2 hover:text-[#dfc06a]">
                            {t.termsLink}
                          </a>
                          .
                        </span>
                      </label>
                      {fieldErrors.acceptTerms ? <p className={fieldErrorTextClass}>{t.termsError}</p> : null}
                    </div>
                  </div>
                )}
                {/* A partner or owner is asked here only for missing contact details, never how they found us. */}
                {form.howDidYouHear !== "partner" && form.howDidYouHear !== "presentation" ? (
                <div className="space-y-3 border-t border-white/10 pt-5">
                  <div>
                    <p className={labelClass}>{t.howDidYouHear}</p>
                    <div
                      data-wizard-field="howDidYouHear"
                      className={wizardGroupShell(!!fieldErrors.howDidYouHear, "mt-2 flex flex-col gap-2")}
                    >
                      {HOW_DID_YOU_HEAR_OPTIONS.map((option) => (
                        <div key={option} className="flex flex-col gap-2">
                          <OptionCard
                            label={opt(option)}
                            selected={form.howDidYouHear === option}
                            onClick={() => {
                              setForm((p) => ({
                                ...p,
                                howDidYouHear: option,
                                ...(option === "Referral from another company"
                                  ? {}
                                  : {
                                      referralCompanyName: "",
                                      referralEmail: "",
                                    }),
                              }));
                              clearFieldError("howDidYouHear");
                              clearFieldError("referralCompanyName");
                              clearFieldError("referralEmail");
                            }}
                          />
                          {option === "Referral from another company" ? (
                            <div
                              className="overflow-hidden"
                              style={{
                                maxHeight:
                                  form.howDidYouHear === "Referral from another company" ? "18rem" : "0px",
                                transition: reducedMotion ? "none" : "max-height 300ms ease",
                              }}
                              aria-hidden={form.howDidYouHear !== "Referral from another company"}
                            >
                              <div
                                className={`space-y-3 pl-1 ${
                                  form.howDidYouHear === "Referral from another company"
                                    ? ""
                                    : "pointer-events-none"
                                }`}
                              >
                                <div data-wizard-field="referralCompanyName">
                                  <input
                                    className={wizardInputClass(!!fieldErrors.referralCompanyName)}
                                    value={form.referralCompanyName}
                                    onChange={(e) => {
                                      setForm((p) => ({ ...p, referralCompanyName: e.target.value }));
                                      clearFieldError("referralCompanyName");
                                    }}
                                    placeholder={t.phReferralCompany}
                                    autoComplete="organization"
                                  />
                                  {fieldErrors.referralCompanyName ? (
                                    <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p>
                                  ) : null}
                                </div>
                                <div data-wizard-field="referralEmail">
                                  <input
                                    className={wizardInputClass(!!fieldErrors.referralEmail)}
                                    type="email"
                                    value={form.referralEmail}
                                    onChange={(e) => {
                                      setForm((p) => ({ ...p, referralEmail: e.target.value }));
                                      clearFieldError("referralEmail");
                                    }}
                                    placeholder={t.phReferralEmail}
                                    autoComplete="email"
                                  />
                                  {fieldErrors.referralEmail ? (
                                    <p className={fieldErrorTextClass}>{t.referralEmailError}</p>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                    {fieldErrors.howDidYouHear ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                </div>
                ) : null}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.step1Title}</h2>
                {!presentationRequesterKind(searchParams, isPresentation) && <div data-wizard-field="requesterKind">
                  <p className={labelClass}>{t.requesterKindQuestion}</p>
                  <div className={wizardGroupShell(!!fieldErrors.requesterKind, "grid grid-cols-1 gap-2 md:grid-cols-2")}>
                    {REQUESTER_KIND_OPTIONS.map((option) => (
                      <OptionCard
                        key={option.value}
                        label={t[option.labelKey]}
                        sublabel={t[option.helpKey]}
                        selected={form.requesterKind === option.value}
                        onClick={() => {
                          // An agency is never offered staffing: a staffing choice made before is cleared.
                          setForm((p) => ({
                            ...p,
                            requesterKind: option.value,
                            hiringType: keepServiceIfAllowed(p.hiringType, option.value),
                          }));
                          clearFieldError("requesterKind");
                        }}
                      />
                    ))}
                  </div>
                  {fieldErrors.requesterKind ? <p className={fieldErrorTextClass}>{t.requesterKindError}</p> : null}
                </div>}
                {/* The services follow the known or chosen company type. */}
                {form.requesterKind ? (
                <div data-wizard-field="hiringType">
                  <p className={labelClass}>{t.serviceQuestion}</p>
                  <div className={wizardGroupShell(!!fieldErrors.hiringType, "grid grid-cols-1 gap-2")}>
                    {serviceCardsFor(
                      SERVICE_OPTIONS.map((o) => ({ ...o, key: o.value })),
                      form.requesterKind || null,
                    ).map((option) => (
                      <OptionCard
                        key={option.value}
                        label={t[option.labelKey]}
                        sublabel={t[option.helpKey]}
                        selected={form.hiringType === option.value}
                        disabled={option.comingSoon}
                        onClick={() => {
                          setForm((p) => ({ ...p, hiringType: option.value }));
                          clearFieldError("hiringType");
                        }}
                      />
                    ))}
                  </div>
                  {fieldErrors.hiringType ? <p className={fieldErrorTextClass}>{t.serviceError}</p> : null}
                  {form.hiringType !== "advertising" ? (
                    <p className="mt-2 text-xs text-white/55">{DETAILED_OFFER_NOTE}</p>
                  ) : null}
                </div>
                ) : null}
                {form.hiringType === "advertising" ? (
                  <div
                    data-wizard-field="advertisingHandoff"
                    className="space-y-3 rounded-[12px] border border-[rgba(201,168,76,0.35)] bg-[rgba(201,168,76,0.06)] p-5"
                  >
                    <p className="text-base font-bold text-white">{t.advertTitle}</p>
                    <p className="text-sm text-white/75">
                      {t.advertBody1}
                      {" "}
                      {t.advertBody2}
                    </p>
                    <Link
                      href={advertHref}
                      prefetch={false}
                      onClick={() => trackEvent("request_advert_handoff", { industry: form.industry || "unknown" })}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#C9A84C] px-6 py-3 text-sm font-bold text-[#0D1B2A] transition-colors hover:bg-[#b8953f]"
                    >
                      {t.advertLink}
                    </Link>
                    <p className="text-xs text-white/55">{t.advertAlt}</p>
                  </div>
                ) : (
                <>
                <div>
                  <p className={labelClass}>{t.jobCategory}</p>
                  <div
                    data-wizard-field="industry"
                    className={wizardGroupShell(!!fieldErrors.industry, "grid grid-cols-1 gap-3 md:grid-cols-2")}
                  >
                    {INDUSTRY_OPTIONS.map((option) => (
                      <OptionCard
                        key={option}
                        label={opt(option)}
                        selected={form.industry === option}
                        onClick={() => {
                          setForm((p) => ({ ...p, industry: option }));
                          clearFieldError("industry");
                        }}
                      />
                    ))}
                  </div>
                  {fieldErrors.industry ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
                <div>
                  <p className={labelClass}>
                    {t.jobSummary}{" "}
                    <span className="font-normal normal-case tracking-normal text-white/55">{t.optional}</span>
                  </p>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {["General hiring inquiry", "Urgent replacement need", "Planned team expansion", "Project-specific hiring"].map((option) => (
                      <OptionCard key={option} label={opt(option)} selected={form.jobSummary === option} onClick={() => setForm((p) => ({ ...p, jobSummary: option }))} />
                    ))}
                  </div>
                </div>
                <div data-wizard-field="workerType">
                  <p className={labelClass}>{t.tradeOrPosition}</p>
                  {workerTypeOptions.length > 0 ? (
                    <div className={wizardGroupShell(!!fieldErrors.workerType)}>
                      <div className="flex flex-wrap gap-2">
                        {workerTypeOptions.map((role) => (
                          <button
                            key={role}
                            type="button"
                            onClick={() => {
                              setForm((p) => ({ ...p, workerType: role === "Other" ? "" : role }));
                              clearFieldError("workerType");
                            }}
                            className={`min-h-[48px] rounded-[12px] border px-4 py-2.5 text-sm font-semibold transition-all duration-150 ${
                              form.workerType === role || (role === "Other" && !workerTypeOptions.slice(0, -1).includes(form.workerType) && form.workerType !== "")
                                ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]"
                                : "border-white/20 text-white/70 hover:border-[rgba(201,168,76,0.4)]"
                            }`}
                          >
                            {positionLabel(lang, role)}
                          </button>
                        ))}
                      </div>
                      {(!workerTypeOptions.slice(0, -1).includes(form.workerType) || form.workerType === "") && workerTypeOptions.includes("Other") && (
                        <input
                          className={`${wizardInputClass(false)} mt-3`}
                          value={workerTypeOptions.slice(0, -1).includes(form.workerType) ? "" : form.workerType}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, workerType: e.target.value }));
                            clearFieldError("workerType");
                          }}
                          placeholder={t.phCustomPosition}
                        />
                      )}
                    </div>
                  ) : (
                    <input
                      className={wizardInputClass(!!fieldErrors.workerType)}
                      value={form.workerType}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, workerType: e.target.value }));
                        clearFieldError("workerType");
                      }}
                      placeholder={t.phPositionNoIndustry}
                    />
                  )}
                  {fieldErrors.workerType ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
                {(() => {
                  const roleSkills = ROLE_SKILLS[form.workerType.trim()] ?? [];
                  if (roleSkills.length === 0) return null;
                  return (
                    <div className="mt-6">
                      <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.12em] text-white/55">
                        {t.requiredSkills}
                      </label>
                      <p className="mb-4 text-sm text-white/50">{t.requiredSkillsHelp}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {roleSkills.map((skill) => (
                          <label
                            key={skill}
                            className="flex cursor-pointer items-center gap-3 rounded-[4px] border border-white/10 p-3 transition-colors hover:border-white/20"
                          >
                            <input
                              type="checkbox"
                              checked={requiredSkills.includes(skill)}
                              onChange={() => toggleSkill(skill)}
                              className="h-4 w-4 accent-[#C9A84C]"
                            />
                            <span className="text-sm text-white/80">{skillLabel(lang, skill)}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                <div data-wizard-field="locations">
                  <p className={labelClass}>{t.location}</p>
                  <div className={wizardGroupShell(!!fieldErrors.locations)}>
                    <input
                      className={wizardInputClass(false)}
                      value={citySearch}
                      onChange={(e) => {
                        setCitySearch(e.target.value);
                        clearFieldError("locations");
                      }}
                      onKeyDown={(e) => {
                        // Enter keeps the typed place instead of sending the step.
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addTypedPlace();
                        }
                      }}
                      placeholder={t.phLocation}
                      maxLength={80}
                    />
                    <div className="mt-2 flex max-h-[150px] flex-wrap gap-2 overflow-auto">
                      {customLocations.map((place) => (
                        <button
                          key={`custom-${place}`}
                          type="button"
                          onClick={() => toggleLocation(place)}
                          aria-label={fill(t.removePlace, { place })}
                          className="min-h-[40px] rounded-full border border-[#C9A84C] bg-[rgba(201,168,76,0.1)] px-3 py-1.5 text-xs text-[#C9A84C]"
                        >
                          {place} ×
                        </button>
                      ))}
                      {typedPlace && !filteredCities.some((city) => city.toLowerCase() === typedPlace.toLowerCase()) ? (
                        <button
                          type="button"
                          onClick={addTypedPlace}
                          className="min-h-[40px] rounded-full border border-dashed border-[#C9A84C]/70 px-3 py-1.5 text-xs text-[#C9A84C]"
                        >
                          {fill(t.addPlace, { place: typedPlace })}
                        </button>
                      ) : null}
                      {filteredCities.slice(0, 10).map((city) => (
                        <button
                          key={city}
                          type="button"
                          onClick={() => toggleLocation(city)}
                          className={`min-h-[40px] rounded-full border px-3 py-1.5 text-xs ${form.locations.includes(city) ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/70"}`}
                        >
                          {city}
                        </button>
                      ))}
                    </div>
                  </div>
                  {fieldErrors.locations ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div data-wizard-field="candidates">
                    <p className={labelClass}>{t.numberOfWorkers}</p>
                    <div className={wizardGroupShell(!!fieldErrors.candidates, "flex items-center gap-3")}>
                      <button
                        type="button"
                        className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg border border-[#C9A84C] text-[#C9A84C]"
                        onClick={() => {
                          setForm((p) => ({ ...p, candidates: Math.max(1, p.candidates - 1) }));
                          clearFieldError("candidates");
                        }}
                      >
                        -
                      </button>
                      <span className="min-w-12 text-center text-2xl font-bold">{form.candidates}</span>
                      <button
                        type="button"
                        className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg border border-[#C9A84C] text-[#C9A84C]"
                        onClick={() => {
                          setForm((p) => ({ ...p, candidates: p.candidates + 1 }));
                          clearFieldError("candidates");
                        }}
                      >
                        +
                      </button>
                    </div>
                    {fieldErrors.candidates ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  {/* Staffing: no contract type to choose; our people are hired out for the assignment. */}
                  {form.hiringType !== "staffing" ? (
                  <div data-wizard-field="contractType">
                    <p className={labelClass}>{t.contractType}</p>
                    <div className={wizardGroupShell(!!fieldErrors.contractType, "space-y-2")}>
                      {["Permanent employment", "Temporary hire", "Project-based"].map((option) => (
                        <OptionCard
                          key={option}
                          label={opt(option)}
                          selected={form.contractType === option}
                          onClick={() => {
                            setForm((p) => ({ ...p, contractType: option }));
                            clearFieldError("contractType");
                          }}
                        />
                      ))}
                    </div>
                    {fieldErrors.contractType ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  ) : null}
                </div>
                <div>
                  <p className={labelClass}>{t.startDate}</p>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {(["Immediate", "Specific start date"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm ${form.startDateMode === mode ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/60"}`}
                        onClick={() => {
                          setForm((p) => ({ ...p, startDateMode: mode }));
                          clearFieldError("startDate");
                        }}
                      >
                        {opt(mode)}
                      </button>
                    ))}
                  </div>
                  {form.startDateMode === "Specific start date" ? (
                    <div data-wizard-field="startDate">
                      <input
                        type="date"
                        className={wizardInputClass(!!fieldErrors.startDate)}
                        value={form.startDate}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, startDate: e.target.value }));
                          clearFieldError("startDate");
                        }}
                      />
                      {fieldErrors.startDate ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                    </div>
                  ) : null}
                </div>
                {/*
                  Staffing: the worksite address, optional, and the assignment
                  period, required once any part of the address is given (the
                  owner, 25 September 2026). Same fields and names as before,
                  so the letters and the ATS read them as they did. The period
                  shows only once an address is typed, to keep the step short.
                */}
                {form.hiringType === "staffing" ? (
                  <div className="space-y-4">
                    <div>
                      <p className={labelClass}>{t.worksiteAddress} {OPTIONAL_TAG}</p>
                      <div className="space-y-3">
                        <div data-wizard-field="worksiteStreet">
                          <input
                            className={wizardInputClass(!!fieldErrors.worksiteStreet)}
                            value={form.roleAnswers.staffing.worksiteStreet}
                            onChange={(e) => setStaffing({ worksiteStreet: e.target.value })}
                            placeholder={t.phStreet}
                            aria-label={t.ariaStreet}
                            autoComplete="street-address"
                            maxLength={120}
                          />
                        </div>
                        <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-3">
                          <div data-wizard-field="worksitePostcode">
                            <input
                              className={wizardInputClass(!!fieldErrors.worksitePostcode)}
                              value={form.roleAnswers.staffing.worksitePostcode}
                              onChange={(e) => {
                                setStaffing({ worksitePostcode: e.target.value.replace(/\D/g, "").slice(0, 4) });
                                clearFieldError("worksitePostcode");
                              }}
                              placeholder={t.phPostcode}
                              aria-label={t.ariaPostcode}
                              inputMode="numeric"
                              autoComplete="postal-code"
                            />
                            {fieldErrors.worksitePostcode ? <p className={fieldErrorTextClass}>{t.postcodeError}</p> : null}
                          </div>
                          <div data-wizard-field="worksiteCity">
                            <input
                              className={wizardInputClass(!!fieldErrors.worksiteCity)}
                              value={form.roleAnswers.staffing.worksiteCity}
                              onChange={(e) => setStaffing({ worksiteCity: e.target.value })}
                              placeholder={form.locations[0] ? fill(t.phCityExample, { city: form.locations[0] }) : t.phCity}
                              aria-label={t.ariaCity}
                              autoComplete="address-level2"
                              maxLength={80}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* How long they need the people, asked on every staffing request (the owner, 28 September 2026). */}
                    {(
                      <div>
                        <p className={labelClass}>{t.assignmentPeriod}</p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div data-wizard-field="periodFrom">
                            <p className="mb-1 text-xs text-white/55">{t.from}</p>
                            <input
                              type="date"
                              aria-label={t.ariaFrom}
                              className={wizardInputClass(!!fieldErrors.periodFrom)}
                              value={form.roleAnswers.staffing.periodFrom}
                              onChange={(e) => {
                                setStaffing({ periodFrom: e.target.value, periodOpenEnded: false });
                                clearFieldError("periodFrom");
                              }}
                            />
                            {fieldErrors.periodFrom ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                          </div>
                          <div data-wizard-field="periodTo">
                            <p className="mb-1 text-xs text-white/55">{t.to}</p>
                            <input
                              type="date"
                              aria-label={t.ariaTo}
                              className={wizardInputClass(!!fieldErrors.periodTo)}
                              value={form.roleAnswers.staffing.periodTo}
                              min={form.roleAnswers.staffing.periodFrom || undefined}
                              onChange={(e) => {
                                setStaffing({ periodTo: e.target.value, periodOpenEnded: false });
                                clearFieldError("periodTo");
                              }}
                            />
                            {fieldErrors.periodTo ? <p className={fieldErrorTextClass}>{t.periodToError}</p> : null}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
                </>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.step2Title}</h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <p className={labelClass}>{t.salaryMode}</p>
                    <div className="flex gap-2">
                      {(["Range", "Fixed"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm focus:outline-none focus-visible:border-2 focus-visible:border-[#C9A84C] ${form.salaryMode === mode ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/60"}`}
                          onClick={() => setForm((p) => ({ ...p, salaryMode: mode }))}
                        >
                          {opt(mode)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className={labelClass}>{t.salaryPeriod}</p>
                    <div className="flex gap-2">
                      {(["per hour", "per month"] as const).map((period) => (
                        <button
                          key={period}
                          type="button"
                          className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm focus:outline-none focus-visible:border-2 focus-visible:border-[#C9A84C] ${form.salaryPeriod === period ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/60"}`}
                          onClick={() => setForm((p) => ({ ...p, salaryPeriod: period }))}
                        >
                          {period === "per hour" ? t.perHour : t.perMonth}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
                    <p className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#C9A84C]">
                      {t.salaryPerHourNok}
                    </p>
                    <a
                      href="https://www.arbeidstilsynet.no/arbeidsforhold/lonn/minstelonn/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[11px] font-medium text-[#C9A84C] underline decoration-[#C9A84C]/40 underline-offset-2 hover:text-[#b8953f]"
                    >
                      {t.minWagesLink}
                    </a>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div data-wizard-field="salaryMin">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        className={wizardInputClass(!!fieldErrors.salaryMin)}
                        value={form.salaryMin}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, salaryMin: e.target.value }));
                          clearFieldError("salaryMin");
                        }}
                        placeholder={t.phSalaryMin}
                      />
                      {fieldErrors.salaryMin ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                    </div>
                    <div data-wizard-field="salaryMax">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        className={wizardInputClass(!!fieldErrors.salaryMax)}
                        value={form.salaryMax}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, salaryMax: e.target.value }));
                          clearFieldError("salaryMax");
                        }}
                        placeholder={t.phSalaryMax}
                      />
                      {fieldErrors.salaryMax ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                    </div>
                  </div>
                  <p className="text-[11px] leading-snug" style={{ color: "rgba(255,255,255,0.62)" }}>
                    {t.minWageNote}
                  </p>
                </div>
                <div data-wizard-field="accommodation">
                  <p className={labelClass}>{t.accommodation}</p>
                  <div className={wizardGroupShell(!!fieldErrors.accommodation, "grid grid-cols-1 gap-2 md:grid-cols-2")}>
                    {[ACCOMMODATION_WE_HELP, ACCOMMODATION_CANDIDATE_OWN].map((option) => (
                      <OptionCard
                        key={option}
                        label={opt(option)}
                        selected={form.accommodation === option}
                        onClick={() => {
                          setForm((p) => ({
                            ...p,
                            accommodation: option,
                            accommodationCost: option === ACCOMMODATION_WE_HELP ? p.accommodationCost : "",
                          }));
                          clearFieldError("accommodation");
                        }}
                      />
                    ))}
                  </div>
                  {fieldErrors.accommodation ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
                <div
                  aria-hidden={form.accommodation !== ACCOMMODATION_WE_HELP}
                  className={`overflow-hidden transition-all duration-200 ease-out ${
                    form.accommodation === ACCOMMODATION_WE_HELP
                      ? "max-h-[160px] opacity-100"
                      : "pointer-events-none max-h-0 opacity-0"
                  }`}
                >
                  <div className="pb-1 pt-2">
                    <p className={labelClass}>{t.accommodationCost}</p>
                    <input
                      className={wizardInputClass(false)}
                      value={form.accommodation === ACCOMMODATION_WE_HELP ? form.accommodationCost : ""}
                      onChange={(e) => {
                        if (form.accommodation !== ACCOMMODATION_WE_HELP) return;
                        setForm((p) => ({ ...p, accommodationCost: e.target.value }));
                      }}
                      placeholder={t.phAccommodationCost}
                      tabIndex={form.accommodation === ACCOMMODATION_WE_HELP ? 0 : -1}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div data-wizard-field="localTransport">
                    <p className={labelClass}>{t.localTravel}</p>
                    <div className={wizardGroupShell(!!fieldErrors.localTransport, "flex flex-wrap gap-2")}>
                      {["Covered", "Not covered"].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm ${form.localTransport === opt ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/60"}`}
                          onClick={() => {
                            setForm((p) => ({ ...p, localTransport: opt }));
                            clearFieldError("localTransport");
                          }}
                        >
                          {optionLabel(lang, opt)}
                        </button>
                      ))}
                    </div>
                    {fieldErrors.localTransport ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  <div data-wizard-field="internationalTransport">
                    <p className={`${labelClass} normal-case`}>{t.internationalTravelCosts}</p>
                    <div className={wizardGroupShell(!!fieldErrors.internationalTransport, "flex flex-col gap-3")}>
                      {(
                        [
                          { value: "company_covered" as const, label: t.intlCovered },
                          { value: "own_responsibility" as const, label: t.intlOwn },
                        ] as const
                      ).map((opt) => (
                        <label
                          key={opt.value}
                          className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[12px] border px-4 py-3 ${
                            form.internationalTransport === opt.value
                              ? "border-[#C9A84C] bg-[rgba(201,168,76,0.08)] text-[#C9A84C]"
                              : "border-white/10 bg-white/[0.03] text-white"
                          }`}
                        >
                          <input
                            type="radio"
                            name="internationalTravelCosts"
                            value={opt.value}
                            checked={form.internationalTransport === opt.value}
                            onChange={() => {
                              setForm((p) => ({ ...p, internationalTransport: opt.value }));
                              clearFieldError("internationalTransport");
                            }}
                            className="h-4 w-4 shrink-0 accent-[#C9A84C] focus:outline-none"
                          />
                          <span className="text-sm font-semibold">{opt.label}</span>
                        </label>
                      ))}
                    </div>
                    {fieldErrors.internationalTransport ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                </div>
                <div className="self-start">
                  <p className={labelClass}>{t.rotation}</p>
                  <select
                    aria-label={t.ariaRotation}
                    value={form.rotationSchedule}
                    onChange={(e) => setForm((p) => ({ ...p, rotationSchedule: e.target.value }))}
                    className="block w-[min(288px,92vw)] max-w-[288px] min-h-[44px] rounded-[12px] border border-white/10 bg-white/[0.05] px-3 py-3 text-sm text-white focus:outline-none focus:border-2 focus:border-[#C9A84C]"
                  >
                    {ROTATION_SCHEDULE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt} className="bg-[#0D1B2A] text-white">
                        {optionLabel(lang, opt)}
                      </option>
                    ))}
                  </select>
                </div>
                {form.hiringType === "staffing" ? (
                  <div className="space-y-4 border-t border-white/10 pt-5">
                    <div>
                      <p className="text-base font-bold text-white">{t.assignmentTitle}</p>
                      <p className="mt-1 text-xs text-white/55">{t.assignmentHelp}</p>
                    </div>
                    <div data-wizard-field="hoursPerWeek">
                      <p className={labelClass}>{t.hoursPerWeek}</p>
                      <input
                        className={wizardInputClass(!!fieldErrors.hoursPerWeek, "max-w-[10rem]")}
                        value={form.roleAnswers.staffing.hoursPerWeek}
                        onChange={(e) => setStaffing({ hoursPerWeek: e.target.value.replace(/[^\d.,]/g, "").slice(0, 5) })}
                        placeholder={t.phHours}
                        inputMode="decimal"
                      />
                      {fieldErrors.hoursPerWeek ? <p className={fieldErrorTextClass}>{t.hoursError}</p> : null}
                    </div>
                    <div>
                      <p className={labelClass}>{t.shiftPattern} {OPTIONAL_TAG}</p>
                      <ChoiceChips
                        ariaLabel={t.shiftPattern}
                        labelFor={opt}
                        options={SHIFT_PATTERNS}
                        selected={form.roleAnswers.staffing.shiftPattern}
                        onPick={(v) => {
                          const list = form.roleAnswers.staffing.shiftPattern;
                          setStaffing({ shiftPattern: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] });
                        }}
                      />
                    </div>
                    <div>
                      <p className={labelClass}>{t.approverQuestion}</p>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div data-wizard-field="approverName">
                          <input
                            className={wizardInputClass(!!fieldErrors.approverName)}
                            value={form.roleAnswers.staffing.approverName}
                            onChange={(e) => setStaffing({ approverName: e.target.value })}
                            placeholder={t.phName}
                            maxLength={120}
                          />
                          {fieldErrors.approverName ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                        </div>
                        <div data-wizard-field="approverPhone">
                          <input
                            className={wizardInputClass(!!fieldErrors.approverPhone)}
                            value={form.roleAnswers.staffing.approverPhone}
                            onChange={(e) => setStaffing({ approverPhone: e.target.value.replace(/[^\d+\s]/g, "").slice(0, 20) })}
                            placeholder={t.phPhoneShort}
                            inputMode="tel"
                          />
                          {fieldErrors.approverPhone ? <p className={fieldErrorTextClass}>{t.approverPhoneError}</p> : null}
                        </div>
                      </div>
                    </div>
                    <div data-wizard-field="ppeProvided">
                      <p className={labelClass}>{t.ppeQuestion}</p>
                      <ChoiceChips
                        ariaLabel={t.ariaPpe}
                        labelFor={opt}
                        options={YES_NO}
                        selected={[form.roleAnswers.staffing.ppeProvided]}
                        invalid={!!fieldErrors.ppeProvided}
                        onPick={(v) => setStaffing({ ppeProvided: form.roleAnswers.staffing.ppeProvided === v ? "" : v })}
                      />
                      {fieldErrors.ppeProvided ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                    </div>
                  </div>
                ) : null}
                {/* Sourcing ends with the client hiring, so it asks about their hiring process too. */}
                {form.hiringType === "recruitment" || form.hiringType === "sourcing" ? (
                  <div className="space-y-4 border-t border-white/10 pt-5">
                    <div>
                      <p className="text-base font-bold text-white">{t.hiringProcessTitle}</p>
                      <p className="mt-1 text-xs text-white/55">{t.hiringProcessHelp}</p>
                    </div>
                    <div data-wizard-field="probation">
                      <p className={labelClass}>{t.probation}</p>
                      <ChoiceChips
                        ariaLabel={t.probation}
                        labelFor={opt}
                        options={PROBATION_OPTIONS}
                        selected={[form.roleAnswers.recruitment.probation]}
                        invalid={!!fieldErrors.probation}
                        onPick={(v) => setRecruitment({ probation: form.roleAnswers.recruitment.probation === v ? "" : v })}
                      />
                      {fieldErrors.probation ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                    </div>
                    <div data-wizard-field="interviewRounds">
                      <p className={labelClass}>{t.interviewRounds}</p>
                      <ChoiceChips
                        ariaLabel={t.interviewRounds}
                        options={INTERVIEW_ROUND_OPTIONS}
                        selected={[form.roleAnswers.recruitment.interviewRounds]}
                        invalid={!!fieldErrors.interviewRounds}
                        onPick={(v) => setRecruitment({ interviewRounds: form.roleAnswers.recruitment.interviewRounds === v ? "" : v })}
                      />
                      {fieldErrors.interviewRounds ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                    </div>
                    <div>
                      <p className={labelClass}>{t.interviewer} {OPTIONAL_TAG}</p>
                      <input
                        className={wizardInputClass(false)}
                        value={form.roleAnswers.recruitment.interviewer}
                        onChange={(e) => setRecruitment({ interviewer: e.target.value })}
                        placeholder={t.phInterviewer}
                        maxLength={200}
                      />
                    </div>
                    <div>
                      <p className={labelClass}>{t.hireBy} {OPTIONAL_TAG}</p>
                      <input
                        type="date"
                        className={wizardInputClass(false, "max-w-[14rem]")}
                        value={form.roleAnswers.recruitment.hireBy}
                        onChange={(e) => setRecruitment({ hireBy: e.target.value })}
                      />
                    </div>
                  </div>
                ) : null}
                <div className="rounded-[10px] border border-[rgba(201,168,76,0.2)] px-4 py-4">
                  <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-white/85">
                    <input type="checkbox" checked={form.subscribeUpdates} onChange={(event) => setForm((previous) => ({ ...previous, subscribeUpdates: event.target.checked }))} className="mt-1 h-5 w-5 shrink-0 accent-[#C9A84C]" />
                    <span>{t.subscribeLabel}</span>
                  </label>
                  <p className="mt-3 text-xs leading-relaxed text-white/60">
                    {t.subscribeHelp}{" "}
                    <Link href={SUPPORT_PAGE_PATH} className="text-[#C9A84C] underline">
                      {t.subscribeHelpSupport}
                    </Link>
                    .
                  </p>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.step3Title}</h2>
                <div data-wizard-field="qualification">
                  <p className={labelClass}>{t.qualification}</p>
                  <div className={wizardGroupShell(!!fieldErrors.qualification, "grid grid-cols-1 gap-2 md:grid-cols-2")}>
                    {["No minimum", "1 to 2 years", "3 to 5 years", "5+ years"].map((opt) => (
                      <OptionCard
                        key={opt}
                        label={optionLabel(lang, opt)}
                        selected={form.qualification === opt}
                        onClick={() => {
                          setForm((p) => ({ ...p, qualification: opt }));
                          clearFieldError("qualification");
                        }}
                      />
                    ))}
                  </div>
                  {fieldErrors.qualification ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
                <div data-wizard-field="dNumberChoice">
                  <div className={wizardGroupShell(!!fieldErrors.dNumberChoice, "flex flex-col gap-3")}>
                    {(
                      [
                        { value: "has_d_number" as const, label: t.dNumberHas },
                        { value: "we_handle" as const, label: t.dNumberWeHandle },
                      ] as const
                    ).map((opt) => (
                      <label
                        key={opt.value}
                        className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[12px] border px-4 py-3 ${
                          form.dNumberChoice === opt.value
                            ? "border-[#C9A84C] bg-[rgba(201,168,76,0.08)] text-[#C9A84C]"
                            : "border-white/10 bg-white/[0.03] text-white"
                        }`}
                      >
                        <input
                          type="radio"
                          name="dNumberChoice"
                          value={opt.value}
                          checked={form.dNumberChoice === opt.value}
                          onChange={() => {
                            setForm((p) => ({ ...p, dNumberChoice: opt.value }));
                            clearFieldError("dNumberChoice");
                          }}
                          className="h-4 w-4 shrink-0 accent-[#C9A84C] focus:outline-none"
                        />
                        <span className="text-sm font-semibold">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  {fieldErrors.dNumberChoice ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
                <div>
                  <p className={labelClass}>
                    {t.drivingLicense}{" "}
                    <span className="font-normal normal-case tracking-normal text-white/55">{t.optional}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {NORWEGIAN_DRIVING_LICENSE_CLASSES.map((cls) => {
                      const selected = form.driverLicenseSelections.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => toggleDriverLicenseChip(cls)}
                          className={`min-h-[40px] rounded-lg border border-solid px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:border-2 focus-visible:border-[#C9A84C] ${
                            selected
                              ? "border-[rgba(255,255,255,0.2)] bg-[#C9A84C] text-[#0D1B2A]"
                              : "border-[rgba(255,255,255,0.2)] bg-transparent text-white/90"
                          }`}
                        >
                          {cls}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => toggleDriverLicenseChip(NO_DRIVING_LICENSE_REQUIRED)}
                      className={`min-h-[40px] rounded-lg border border-solid px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:border-2 focus-visible:border-[#C9A84C] ${
                        form.driverLicenseSelections.includes(NO_DRIVING_LICENSE_REQUIRED)
                          ? "border-[rgba(255,255,255,0.2)] bg-[#C9A84C] text-[#0D1B2A]"
                          : "border-[rgba(255,255,255,0.2)] bg-transparent text-white/90"
                      }`}
                    >
                      {opt(NO_DRIVING_LICENSE_REQUIRED)}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {[
                    { label: t.tradeCertPreferred, key: "tradeCertificatePreferred" as const },
                    { label: t.customerCommRequired, key: "customerCommunicationRequired" as const },
                  ]
                    // A trade that asks "fagbrev required?" below does not also ask "preferred?".
                    .filter(({ key }) => key !== "tradeCertificatePreferred" || !tradeQuestions.some((q) => q.id === "fagbrev"))
                    .map(({ label, key }) => (
                    <div key={key}>
                      <p className={labelClass}>
                        {label}{" "}
                        <span className="font-normal normal-case tracking-normal text-white/55">{t.optional}</span>
                      </p>
                      <div className="flex gap-2">
                        {(["Yes", "No"] as const).map((value) => (
                          <button
                            key={value}
                            type="button"
                            className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm focus:outline-none focus-visible:border-2 focus-visible:border-[#C9A84C] ${
                              form[key] === value
                                ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]"
                                : "border-white/20 text-white/60"
                            }`}
                            onClick={() => setForm((p) => ({ ...p, [key]: value }))}
                          >
                            {opt(value)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-4 border-t border-white/10 pt-5">
                  <p className="text-base font-bold text-white">{t.languageAtWork}</p>
                  <div data-wizard-field="norwegianLevel">
                    <p className={labelClass}>{t.norwegianNeeded}</p>
                    <ChoiceChips
                      ariaLabel={t.norwegianNeeded}
                      labelFor={opt}
                      options={LANGUAGE_LEVELS}
                      selected={[form.roleAnswers.norwegianLevel]}
                      invalid={!!fieldErrors.norwegianLevel}
                      onPick={(v) => {
                        setRole({ norwegianLevel: form.roleAnswers.norwegianLevel === v ? "" : v });
                        clearFieldError("norwegianReason");
                      }}
                    />
                    {fieldErrors.norwegianLevel ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  {norwegianNeedsReason(form.roleAnswers.norwegianLevel) ? (
                    <div data-wizard-field="norwegianReason">
                      <p className={labelClass}>{t.whyNorwegian}</p>
                      <input
                        className={wizardInputClass(!!fieldErrors.norwegianReason)}
                        value={form.roleAnswers.norwegianReason}
                        onChange={(e) => setRole({ norwegianReason: e.target.value })}
                        placeholder={t.phWhyNorwegian}
                        maxLength={300}
                      />
                      <p className="mt-1 text-xs text-white/55">
                        {t.whyNorwegianHelp}
                      </p>
                      {fieldErrors.norwegianReason ? (
                        <p className={fieldErrorTextClass}>{t.whyNorwegianError}</p>
                      ) : null}
                    </div>
                  ) : null}
                  <div data-wizard-field="englishLevel">
                    <p className={labelClass}>{t.englishNeeded}</p>
                    <ChoiceChips
                      ariaLabel={t.englishNeeded}
                      labelFor={opt}
                      options={LANGUAGE_LEVELS}
                      selected={[form.roleAnswers.englishLevel]}
                      invalid={!!fieldErrors.englishLevel}
                      onPick={(v) => setRole({ englishLevel: form.roleAnswers.englishLevel === v ? "" : v })}
                    />
                    {fieldErrors.englishLevel ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                  </div>
                  {/*
                    The team as it is today, never a preference. Asking a client
                    to write down which nationality he would rather have is a
                    sentence that can be quoted back at him, and at us, under
                    likestillings- og diskrimineringsloven. Who is already on the
                    crew, and the language they use between them, answers the
                    same question we actually have: who will fit in on the first
                    day. Both optional.
                  */}
                  <div data-wizard-field="teamNationalities">
                    <p className={labelClass}>
                      {t.teamNationalities} {OPTIONAL_TAG}
                    </p>
                    <input
                      className={wizardInputClass(false)}
                      value={form.roleAnswers.teamNationalities}
                      onChange={(e) => setRole({ teamNationalities: e.target.value })}
                      placeholder={t.phTeamNationalities}
                      maxLength={200}
                    />
                    <p className="mt-1 text-xs text-white/55">
                      {t.teamNationalitiesHelp}
                    </p>
                  </div>
                  <div data-wizard-field="teamLanguage">
                    <p className={labelClass}>
                      {t.teamLanguage} {OPTIONAL_TAG}
                    </p>
                    <input
                      className={wizardInputClass(false)}
                      value={form.roleAnswers.teamLanguage}
                      onChange={(e) => setRole({ teamLanguage: e.target.value })}
                      placeholder={t.phTeamLanguage}
                      maxLength={200}
                    />
                  </div>
                </div>
                {tradeQuestions.length > 0 ? (
                  <div className="space-y-4 border-t border-white/10 pt-5">
                    <p className="text-base font-bold text-white">
                      {fill(t.aboutRole, {
                        role: form.workerType.trim() ? roleInSentence(positionLabel(lang, form.workerType.trim())) : roleInSentence(opt(form.industry)),
                      })}
                    </p>
                    {tradeQuestions.map((q) => {
                      const key = tradeFieldKey(q.id);
                      const answer = form.roleAnswers.trade[q.id];
                      const selected = Array.isArray(answer) ? answer : answer ? [answer] : [];
                      const text = tradeQuestionText(lang, q);
                      return (
                        <div key={q.id} data-wizard-field={key}>
                          <p className={labelClass}>
                            {text.label}
                            {q.required ? null : <> {OPTIONAL_TAG}</>}
                          </p>
                          {text.help ? <p className="mb-2 text-xs text-white/55">{text.help}</p> : null}
                          {q.kind === "text" ? (
                            <input
                              className={wizardInputClass(!!fieldErrors[key])}
                              value={typeof answer === "string" ? answer : ""}
                              onChange={(e) => {
                                const value = e.target.value;
                                setForm((p) => ({
                                  ...p,
                                  roleAnswers: { ...p.roleAnswers, trade: { ...p.roleAnswers.trade, [q.id]: value } },
                                }));
                                clearFieldError(key);
                              }}
                              placeholder={text.placeholder}
                              maxLength={300}
                            />
                          ) : (
                            <ChoiceChips
                              ariaLabel={text.label}
                              labelFor={opt}
                              options={q.kind === "yesno" ? YES_NO : (q.options ?? [])}
                              selected={selected}
                              invalid={!!fieldErrors[key]}
                              onPick={(v) => pickTradeAnswer(q, v)}
                            />
                          )}
                          {fieldErrors[key] ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.step4Title}</h2>
                <p className="text-sm text-white/55">
                  {fill(t.workTasksIntro, {
                    worker: form.workerType.trim()
                      ? fill(t.workerWithRole, { role: roleInSentence(positionLabel(lang, form.workerType.trim())) })
                      : t.workerFallback,
                  })}
                </p>
                <div data-wizard-field="workTasks">
                  <textarea
                    aria-label={t.ariaWorkTasks}
                    rows={6}
                    maxLength={1500}
                    className={wizardInputClass(!!fieldErrors.workTasks, "resize-y")}
                    value={form.workTasks}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, workTasks: e.target.value }));
                      clearFieldError("workTasks");
                    }}
                  />
                  {fieldErrors.workTasks ? (
                    <p className={fieldErrorTextClass}>{t.workTasksError}</p>
                  ) : null}
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.step5Title}</h2>
                <div data-wizard-field="personalQualities">
                  <div className={wizardGroupShell(!!fieldErrors.personalQualities, "flex flex-wrap gap-2")}>
                    {PERSONAL_QUALITY_OPTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleItem("personalQualities", item)}
                        className={`min-h-[40px] rounded-full border px-4 py-2 text-sm ${form.personalQualities.includes(item) ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/70"}`}
                      >
                        {opt(item)}
                      </button>
                    ))}
                  </div>
                  {fieldErrors.personalQualities ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">
                  {t.step6Title}{" "}
                  <span className="text-base font-normal text-white/55">{t.optional}</span>
                </h2>
                <div data-wizard-field="offerItems">
                  <div className={wizardGroupShell(!!fieldErrors.offerItems, "flex flex-wrap gap-2")}>
                    {OFFER_OPTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleItem("offerItems", item)}
                        className={`min-h-[40px] rounded-full border px-4 py-2 text-sm ${form.offerItems.includes(item) ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/70"}`}
                      >
                        {opt(item)}
                      </button>
                    ))}
                  </div>
                  {fieldErrors.offerItems ? <p className={fieldErrorTextClass}>{FIELD_ERROR_MSG}</p> : null}
                </div>
              </div>
            )}

            {step === 7 && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.step7Title}</h2>
                <p className="text-sm text-white/55">
                  {[
                    isPresentation ? t.reviewIntroPresentation : t.reviewIntro,
                    // Staffing: pay and conditions are agreed with the client separately (24 September 2026).
                    askConditions ? "" : t.reviewConditionsSeparate,
                    DETAILED_OFFER_NOTE,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </p>
                {/*
                  What the client is actually confirming. Until 23 September
                  2026 this step showed only the free-text block below, which is
                  built from what he typed and picked in the last four steps.
                  Everything chosen earlier - the service, the position, the
                  place, how many, the pay, when - was saved and sent, but never
                  shown back, so the last click before submitting confirmed less
                  than half the request.
                */}
                <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-[12px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-4 text-sm sm:grid-cols-2">
                  {reviewRows.map((row) => (
                    <div key={row.label} className="flex flex-col">
                      <dt className="text-[11px] uppercase tracking-[0.08em] text-[#C9A84C]">{row.label}</dt>
                      <dd className="text-white/85">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="rounded-[12px] border border-[rgba(201,168,76,0.2)] bg-[rgba(255,255,255,0.04)] p-4">
                  <pre className="whitespace-pre-wrap text-sm text-white/75">
                    {reviewSummaryText}
                  </pre>
                </div>
                {isPresentation ? (
                  /*
                    The three steps where nothing is required, folded in here
                    for a presentation's client and closed by default, so the
                    last screen stays short (owner's decision, 24 September 2026).
                  */
                  <details className="rounded-[12px] border border-white/10 bg-white/[0.02] p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-[#C9A84C]">
                      {t.addMoreDetails} {OPTIONAL_TAG}
                    </summary>
                    <div className="mt-4 space-y-5">
                      <div>
                        <p className={labelClass}>{t.step5Title}</p>
                        <div className="flex flex-wrap gap-2">
                          {PERSONAL_QUALITY_OPTIONS.map((item) => (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleItem("personalQualities", item)}
                              className={`min-h-[40px] rounded-full border px-4 py-2 text-sm ${form.personalQualities.includes(item) ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/70"}`}
                            >
                              {opt(item)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className={labelClass}>{t.step6Title}</p>
                        <div className="flex flex-wrap gap-2">
                          {OFFER_OPTIONS.map((item) => (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleItem("offerItems", item)}
                              className={`min-h-[40px] rounded-full border px-4 py-2 text-sm ${form.offerItems.includes(item) ? "border-[#C9A84C] bg-[rgba(201,168,76,0.1)] text-[#C9A84C]" : "border-white/20 text-white/70"}`}
                            >
                              {opt(item)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className={labelClass}>{t.additionalNotes}</p>
                        <textarea
                          rows={3}
                          className={`${wizardInputClass(false)} resize-none`}
                          value={form.additionalNotes}
                          onChange={(e) => setForm((p) => ({ ...p, additionalNotes: e.target.value }))}
                          placeholder={t.optional}
                        />
                      </div>
                      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-white/85">
                        <input
                          type="checkbox"
                          checked={form.subscribeUpdates}
                          onChange={(event) => setForm((previous) => ({ ...previous, subscribeUpdates: event.target.checked }))}
                          className="mt-1 h-5 w-5 shrink-0 accent-[#C9A84C]"
                        />
                        <span>{t.subscribeLabel}</span>
                      </label>
                    </div>
                  </details>
                ) : null}
              </div>
            )}

            {step === 8 && (
              <div className="space-y-4">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#C9A84C]">{fill(t.stepOf, { n: displayStep, total: TOTAL_STEPS })}</p>
                <h2 className="text-2xl font-extrabold">{t.additionalNotes}</h2>
                <div>
                  <p className={labelClass}>{t.additionalNotesOptional}</p>
                  <textarea
                    rows={4}
                    className={`${wizardInputClass(false)} resize-none`}
                    value={form.additionalNotes}
                    onChange={(e) => setForm((p) => ({ ...p, additionalNotes: e.target.value }))}
                    placeholder={t.optional}
                  />
                </div>
              </div>
            )}

            {step === LAST_STEP ? (
              <div data-wizard-field="payConditions" className="mt-8 border-t border-white/10 pt-6" lang="nb">
                <h3 className="mb-4 text-xl font-extrabold">Lønn og vilkår</h3>
                <PayAndConditions
                  idPrefix="wiz"
                  tone="dark"
                  floor={payFloor}
                  equalTreatment={payBlock.equalTreatment}
                  onEqualTreatment={(v) => setPayBlock((p) => ({ ...p, equalTreatment: v }))}
                  payFrom={payBlock.from}
                  payTo={payBlock.to}
                  onPayFrom={(v) => setPayBlock((p) => ({ ...p, from: v }))}
                  onPayTo={(v) => setPayBlock((p) => ({ ...p, to: v }))}
                  benefits={payBlock.benefits}
                  onToggleBenefit={(b) => setPayBlock((p) => ({ ...p, benefits: toggleBenefit(p.benefits, b) }))}
                  showConfirmError={payTried}
                  rangeError={payTried && payBlock.equalTreatment ? payProblem : null}
                />
              </div>
            ) : null}

            {/* The privacy policy where the details are sent, his instruction of 24 September 2026:
                "cand trimite datele din formular atunci sa fie linkul catre politica de confidentialitate". */}
            {step === LAST_STEP ? (
              <p className="mt-6 text-xs leading-relaxed text-white/55">
                {t.privacyFooter}{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-[#C9A84C] underline underline-offset-2 hover:opacity-80">
                  {t.privacyFooterLink}
                </a>
                .
              </p>
            ) : null}

            <div className="flex items-center justify-between mt-8 pt-4 border-t border-white/10">
              {stepPosition > 0 ? (
                <button
                  type="button"
                  onClick={() => goTo(stepOrder[stepPosition - 1])}
                  disabled={animating || isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/20 text-sm font-medium text-white/70 w-fit transition-colors duration-150 hover:border-[rgba(201,168,76,0.4)] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t.back}
                </button>
              ) : (
                <div />
              )}

              {step === 1 && form.hiringType === "advertising" ? null : (
              <button
                type="submit"
                disabled={animating || isSubmitting}
                className="inline-flex items-center gap-1.5 px-6 py-2 rounded-lg bg-[#C9A84C] text-[#0D1B2A] text-sm font-bold ml-auto w-fit transition-colors duration-150 hover:bg-[#b8953f] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isSubmitting ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#0f1923]/40 border-t-[#0f1923]" />
                    {t.submitting}
                  </>
                ) : step === LAST_STEP ? (
                  t.submit
                ) : (
                  t.continue
                )}
              </button>
              )}
            </div>
          </div>
        </form>
      </main>

      {submitStatus === "error" && (
        <div className="fixed bottom-[88px] left-1/2 z-40 w-[min(520px,calc(100%-2rem))] -translate-x-1/2 rounded-[10px] border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {submitError}
        </div>
      )}

      <style jsx>{`
        .card-enter {
          animation: slideIn ${reducedMotion ? "0ms" : "300ms"} ease forwards;
          animation-delay: 0ms;
          opacity: ${reducedMotion ? "1" : "0"};
          transform: ${reducedMotion ? "translateX(0)" : "translateX(40px)"};
        }
        .card-exit {
          opacity: ${reducedMotion ? "1" : "0"};
          transform: ${reducedMotion ? "translateX(0)" : "translateX(-40px)"};
          transition:
            opacity ${reducedMotion ? "0ms" : "300ms"} ease,
            transform ${reducedMotion ? "0ms" : "300ms"} ease;
        }
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateX(40px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes fadeMsg {
          0% {
            opacity: 0;
          }
          15% {
            opacity: 1;
          }
          85% {
            opacity: 1;
          }
          100% {
            opacity: 0;
          }
        }
        @keyframes panelIn {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
