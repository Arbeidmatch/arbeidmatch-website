// "Vi rekrutterer for dere" from the firm advert form is a request to us, not an
// advert: it goes to RecOS the same way the site's own request forms do, as a
// row in employer_requests that RecOS reads and turns into the proposal card
// the owner approves (src/lib/ats-request-notify.ts). JobbOS keeps its own copy.

import type { SupabaseClient } from "@supabase/supabase-js";

import { tellAtsAboutRequest } from "@/lib/ats-request-notify";

/** The form's Bransje, in the words RecOS already files requests under. */
const CATEGORY: Record<string, string> = {
  "Bil og verksted": "Automotive",
  "Bygg og anlegg": "Construction",
  Elektro: "Electrical",
  "Helse og omsorg": "Healthcare",
  "Hotell, restaurant og service": "Hospitality",
  Håndverk: "Crafts",
  "Industri og produksjon": "Industry",
  "Landbruk, skog og fiske": "Agriculture",
  "Metall og mekanisk": "Metal and mechanical",
  "Renhold og avfall": "Cleaning",
  "Transport og logistikk": "Logistics",
};

const PERIOD: Record<string, string> = { time: "Per hour", måned: "Per month", mnd: "Per month", år: "Per year" };

const str = (v: unknown, max = 2000): string => (typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "");
const list = (v: unknown): string => (Array.isArray(v) ? v.map((x) => str(x, 200)).filter(Boolean).join(", ") : str(v));

export type RecruitInput = {
  number: string;
  recruitRequestId: string;
  department: string | null;
  content: Record<string, unknown>;
  firm: { name: string; orgNumber: string };
  accountEmail: string;
};

/** The employer_requests row for a recruit request; pure, so it is tested on its own. */
export function recruitRequestRow(input: RecruitInput): Record<string, unknown> {
  const c = input.content;
  const places = Array.isArray(c.places) ? (c.places as unknown[]).map((x) => str(x, 120)).filter(Boolean) : [];
  const city = str(c.city, 120) || places[0] || "";
  const title = str(c.title, 200) || "Stilling";
  const count = Number(c.count);
  const headcount = Number.isInteger(count) && count > 0 && count < 1000 ? count : null;
  const pay = [str(c.pay0, 20), str(c.pay1, 20)].filter(Boolean).join("-");
  const per = str(c.per, 20).toLowerCase();
  const answers: Record<string, string> = {
    requestFrom: `Firm advert form, Vi rekrutterer for dere, ${input.number}`,
    jobbosRecruitRequestId: input.recruitRequestId,
    department: input.department ?? "",
    headline: str(c.headline, 300),
    places: places.join(", "),
    employmentType: str(c.type, 120),
    extent: [str(c.extent, 60), str(c.pct, 10) ? `${str(c.pct, 10)} %` : ""].filter(Boolean).join(", "),
    sector: str(c.sector, 60),
    start: str(c.startDate, 20) || str(c.start, 120),
    payKind: str(c.payKind, 60),
    tasks: str(c.tasks),
    whoWeLookFor: str(c.who),
    weOffer: str(c.offer),
    benefits: list(c.ben),
    mustHave: list(c.req),
    workLanguages: list(c.wlang),
    driverLicences: list(c.lic),
    certificates: list(c.certs),
    workDays: list(c.wdays),
    workHours: list(c.whours),
    aboutTheFirm: str(c.about),
    firmWebsite: str(c.web, 300),
  };
  const formAnswers: Record<string, string> = {};
  for (const [k, v] of Object.entries(answers)) if (v) formAnswers[k] = v;
  return {
    company: input.firm.name || "Ukjent firma",
    org_number: input.firm.orgNumber || null,
    email: (str(c.email, 200) || input.accountEmail).toLowerCase(),
    full_name: str(c.contact, 200),
    phone: str(c.phone, 40),
    job_summary: `${headcount ?? 1} x ${title}${city ? `, ${city}` : ""}`,
    hiring_type: "recruitment",
    qualification: "",
    category: (input.department && CATEGORY[input.department]) || input.department || "Other",
    position: title,
    number_of_positions: headcount,
    city,
    start_date: answers.start || null,
    salary: pay || null,
    salary_period: pay ? PERIOD[per] ?? null : null,
    required_skills: [],
    form_answers: formAnswers,
  };
}

// Older rows have an independent id. Only the source reference identifies those.
async function findFiledRequest(admin: SupabaseClient, sourceId: string): Promise<string | null> {
  const { data, error } = await admin
    .from("employer_requests")
    .select("id")
    .contains("form_answers", { jobbosRecruitRequestId: sourceId })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/** Only the writer that creates the intake row should also notify the office. */
export async function fileRecruitRequestInRecos(admin: SupabaseClient, input: RecruitInput) {
  const sourceId = input.recruitRequestId;
  const existing = await findFiledRequest(admin, sourceId);
  if (existing) return { id: existing, created: false };

  // Both concurrent callers can miss the lookup. Use the source UUID as the
  // primary key so the database admits exactly one insert, without an update.
  const { data, error } = await admin.from("employer_requests")
    .insert({ ...recruitRequestRow(input), id: sourceId })
    .select("id").maybeSingle();
  if (error?.code === "23505") {
    const winner = await findFiledRequest(admin, sourceId);
    if (winner) return { id: winner, created: false };
  }
  if (error) throw error;
  if (!data?.id) throw new Error("No employer request receipt");
  // The saved row is also picked up by the inbox if the immediate signal fails.
  if (!(await tellAtsAboutRequest(data.id))) {
    console.warn("[annonse] proposal signal not confirmed for request", data.id);
  }
  return { id: data.id, created: true };
}
