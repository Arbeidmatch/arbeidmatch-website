/**
 * "Min side": what the ATS answers for a client's own page, read defensively,
 * and the few things the page works out itself.
 *
 * The owner's decision of 30 September 2026: a client has their own page, like
 * a candidate, with the details we hold about their firm. The page lives here
 * on arbeidmatch.no; the data and every rule about who may see or change what
 * are the ATS's (its lib/client-profile). This file only shapes the answer for
 * the screen and refuses anything that does not look like what it expects.
 */

import { domainLabel, isDomainKey } from "@/lib/prosjekter/domains";
import { appStateFrom, type AppState } from "@/lib/min-side/app-prompt";
import { recommendFrom, type RecommendState } from "@/lib/min-side/recommend";
import { signoffFrom, type SignoffView } from "@/lib/min-side/signoff";
import { NORWAY_REGIONS } from "@/lib/prosjekter/regions";
import { alertSettingsFrom, type AlertSettings } from "@/lib/min-side/alert-settings";
import { annonserFrom, annonserHint, type Annonser } from "@/lib/min-side/annonser";
import { arbeidsdager, dayMonthNo } from "@/lib/numbers";

export type Company = {
  name: string;
  org_number: string;
  address: string;
  postal_code: string;
  city: string;
  phone: string;
  email: string;
  billing_same_as_address: boolean;
  billing_address: string;
  billing_postal_code: string;
  billing_city: string;
  invoice_email: string;
  invoice_ehf: boolean;
  invoice_reference: string;
  /** ORDER 273: the firm's website, edited in place on Firma; "" from an ATS that does not send it. */
  website: string;
  /** ORDER 773: who signs for the firm and who approves payment (null: the signer); null from an older ATS. */
  signer_payer: SignerPayer | null;
};

export type SignerPerson = { name: string; email: string };
export type SignerPayer = { signer: SignerPerson | null; approver: SignerPerson | null };

/** ORDER 773: one order the firm gave (a request group), its positions and, while one waits, this person's own Confirm link. */
export type OrderPositionNo = { number: number; title: string; line: string; headcount: number | null; confirmed_at: string | null; missing: boolean };
export type ClientOrder = { created_at: string | null; positions: OrderPositionNo[]; confirm_url: string | null };

export type Contact = { id: string; full_name: string; role: string; email: string; phone: string; mine: boolean };

export type Plan = {
  status: "free" | "paid" | "ended";
  until: string | null;
  nextInvoiceOn: string | null;
  cancelled: boolean;
  freeOnly: boolean;
  periodPrice: number;
  billing: "yearly" | "quarterly";
  offer_url: string | null;
};

/** One project of the person's alerts, as Min side lists it (12 October 2026). */
export type MinSideProject = {
  id: string;
  title: string;
  stage: "planned" | "tender" | "awarded";
  buyer_name: string | null;
  regions: string[];
  city: string | null;
  domains: string[];
  description: string | null;
  estimated_value_nok: number | null;
  awarded_value_nok: number | null;
  published_on: string | null;
  deadline_at: string | null;
  documents_url: string | null;
  winners: string[];
  /** ORDER 101: the project's town, the real one or one derived by the ATS; null shows "Sted ikke oppgitt". */
  place: string | null;
  /** ORDER 273: when we first saw it (the "Ny" tag), the expected start, and its finishing trades; empty from an older ATS. */
  first_seen_at?: string | null;
  start_on?: string | null;
  trades?: string[];
};

/** ORDER 100: the subscription's fields (domain keys) and counties (NUTS codes), to preset the staffing request. */
export type AlertChoices = { domains: string[]; regions: string[] };

/** ORDER 101: a town to choose among, with how many of the projects are there. */
export type CityOption = { name: string; count: number };
/** ORDER 101: the one-time question, while it is unanswered: the suggested towns and the county they are in. */
export type CityQuestion = { cities: string[]; county: string };

export type Alerts = {
  plan: Plan | null;
  free_until: string | null;
  projects_url: string | null;
  projects: MinSideProject[];
  choices?: AlertChoices;
  /** ORDER 101: the towns chosen; empty means the whole county. */
  cities?: string[];
  city_options?: CityOption[];
  /** ORDER 101: the day before which the towns cannot change again; null when they may change now. */
  next_city_change?: string | null;
  city_question?: CityQuestion | null;
  /** ORDER 101: YYYY-MM-DD, the last day of a free trial; null when the alerts are not a trial. */
  trial_until?: string | null;
  /** ORDER 273: when the last letter went; a project first seen after it is "Ny". Null: no tag. */
  last_sent_at?: string | null;
  /** ORDER 273: what the client receives, set in Min side; null without an active subscription. */
  settings?: AlertSettings | null;
};

/** ORDER 101: our contact person, shown at the side of Min side. */
export type ContactPerson = { name: string; role: string; phone: string; avatar_url: string | null };
export type Offer = { number: string; title: string; state: string; open: boolean; sent_at: string | null; url: string | null };
export type SignedDocument = { title: string; signed_at: string | null; pdf_url: string | null };

/** A weekly timeliste: one that waits for this person's signature, with the way to it, or one they signed. */
export type WaitingTimesheet = { title: string; sent_at: string | null; url: string | null };
export type Timesheets = { waiting: WaitingTimesheet[]; signed: SignedDocument[] };

export type Invoice = { id: number; number: string; date: string | null; due: string | null; amount: number; outstanding: number; state: string; state_key: "paid" | "open" | "overdue" | "credit"; /** ORDER 284: the two-hour grant for this one invoice's PDF; null from an older ATS. */ pdf_grant: string | null };
/** The firm's invoices, for the person at its invoice address; `allowed` false for anybody else. */
export type Invoices = {
  allowed: boolean;
  rows: Invoice[];
  /** True when a row came without its grant (an older ATS, or no key on the server), so the page draws no link that cannot work (ORDER G2, ORDER 284). */
  pdf_requires_sign_in: boolean;
};

export type CandidatePresentation = { title: string; sent_at: string | null; state: string; url: string | null };

export type Profile = {
  me: { email: string; contact_id: string | null };
  company: Company;
  contacts: Contact[];
  alerts: Alerts | null;
  /** ORDER 50: free months this person may switch on themselves; null when none. */
  free_alerts: { months: number } | null;
  offers: Offer[];
  documents: SignedDocument[];
  timesheets: Timesheets;
  invoices: Invoices;
  candidates: CandidatePresentation[];
  /** U1b: the improvements this person has not ticked yet; empty from an older ATS. */
  whats_new: WhatsNewEntry[];
  /** ORDER 101: our contact person for this client; null leaves the card out. */
  contact_person: ContactPerson | null;
  /** ORDER 157: Bedrifter som ansetter; null for a person without hiring alerts. */
  hiring: Hiring | null;
  /** ORDER 236: the letters we wrote to this person; their e-mail only said one was waiting. Empty from an older ATS. */
  messages: Message[];
  /** ORDER 272: whether the Forsprang app may be offered; null from an older ATS, which offers nothing. */
  app: AppState | null;
  /** ORDER 273: whether the access has a key, and until when "Senere" keeps the key dialog away; null from an older ATS. */
  security: { has_passkey: boolean; prompt_dismissed_until: string | null } | null;
  /** ORDER 274: "Anbefal Prosjektvarsler": the firm's count of five, this person's list, whether the popup is due; null from an older ATS. */
  recommend: RecommendState | null;
  /** ORDER 276: the firm's adverts on JobbOS; null while the owner switch is off or the firm has none there. */
  annonser: Annonser | null;
  /** ORDER 508: the card asking who signs for the firm, the wait for that signature, or the signer's own screen; null from an older ATS. */
  signoff: SignoffView | null;
  /** ORDER 476: "sourcing" for a recruitment or staffing firm, which is offered "Be om kandidater", never staffing; "staffing" from an older ATS. */
  service: MinSideService;
  /** ORDER 773: the firm's orders; empty from an older ATS, and then the section is not listed. */
  orders: ClientOrder[];
};

export type MinSideService = "staffing" | "sourcing";

/** ORDER 476: the sourcing offer's words, as the project alert letter has them. */
export const SOURCING_TEXT_NO = "Trenger dere flere folk til prosjektet, finner og presenterer vi kandidater for dere. Dere intervjuer og ansetter dem selv.";
export const SOURCING_BUTTON_NO = "Be om kandidater";

/**
 * What the green ask for people says and files, by the firm's service (ORDER
 * 476): "Planlegg bemanning" and a staffing request for a client, "Be om
 * kandidater" with the sourcing text and a sourcing request for an agency. The
 * ATS refuses a staffing request from an agency whatever the page sends.
 */
export function planWords(service: MinSideService): { button: string; title: string; intro: string | null; action: "staffing_request" | "sourcing_request" } {
  return service === "sourcing"
    ? { button: SOURCING_BUTTON_NO, title: SOURCING_BUTTON_NO, intro: SOURCING_TEXT_NO, action: "sourcing_request" }
    : { button: "Planlegg bemanning", title: "Planlegg bemanning med oss", intro: null, action: "staffing_request" };
}

/** ORDER 236: one message, as it was approved, its buttons kept as buttons. */
export type Message = { id: string; subject: string; text: string; links: { label: string; href: string }[]; created_at: string; read_at: string | null };

const MESSAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A message id as the ATS writes them, for "message_read". */
export function isMessageId(value: unknown): value is string {
  return typeof value === "string" && MESSAGE_ID.test(value);
}

/** The body of "message_read": one message, or all of them. Null for anything else. */
export function messageReadRequest(raw: Record<string, unknown>): { action: "message_read"; id?: string; all?: true } | null {
  if (raw.all === true) return { action: "message_read", all: true };
  return isMessageId(raw.id) ? { action: "message_read", id: raw.id } : null;
}

/** How many messages wait unread. */
export function unreadMessages(p: Pick<Profile, "messages">): number {
  return p.messages.filter((m) => !m.read_at).length;
}

export type WhatsNewEntry = { id: string; title: string; detail: string; variants: string[]; link: string | null };

/** An item id as the ATS writes them: a date and words, nothing that could be anything else. */
export function isWhatsNewId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-z-]{4,80}$/.test(value);
}

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The key to a person's page, as the ATS hands it out: nothing that could change a path. */
export function isProfileToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN.test(value);
}

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v : null);

/**
 * A link the ATS sent, kept only when it leads to one of our own two sites over
 * https, or to a path on this one. Anything else is not shown as a link.
 */
export function ownLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/^\/(prosjekter|prosjekt|min-side)\/[A-Za-z0-9-]{6,80}$/.test(value)) return value;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:") return null;
    return host === "ats.arbeidmatch.no" || host === "www.arbeidmatch.no" || host === "arbeidmatch.no" ? url.toString() : null;
  } catch {
    return null;
  }
}

function planFrom(raw: unknown): Plan | null {
  const r = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!r) return null;
  const status = r.status === "paid" || r.status === "ended" ? r.status : r.status === "free" ? "free" : null;
  if (!status) return null;
  return {
    status,
    until: day(r.until),
    nextInvoiceOn: day(r.nextInvoiceOn),
    cancelled: r.cancelled === true,
    freeOnly: r.freeOnly === true,
    periodPrice: typeof r.periodPrice === "number" && Number.isFinite(r.periodPrice) ? r.periodPrice : 0,
    billing: r.billing === "quarterly" ? "quarterly" : "yearly",
    offer_url: ownLink(r.offer_url),
  };
}

const numOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
const strings = (v: unknown, max = 20, len = 40) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, len)).slice(0, max) : []);

/** A link to the tender's documents, only over https; anything else is not a link. */
function httpsLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function projectsFrom(raw: unknown): MinSideProject[] {
  return (Array.isArray(raw) ? raw : [])
    .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === "object" && typeof (p as { id?: unknown }).id === "string")
    .filter((p) => p.stage === "planned" || p.stage === "tender" || p.stage === "awarded")
    .map((p) => ({
      id: String(p.id).slice(0, 60),
      title: str(p.title, 300),
      stage: p.stage as MinSideProject["stage"],
      buyer_name: str(p.buyer_name, 200) || null,
      regions: strings(p.regions),
      city: str(p.city, 80) || null,
      domains: strings(p.domains),
      description: str(p.description, 400) || null,
      estimated_value_nok: numOrNull(p.estimated_value_nok),
      awarded_value_nok: numOrNull(p.awarded_value_nok),
      published_on: day(p.published_on),
      deadline_at: typeof p.deadline_at === "string" ? p.deadline_at.slice(0, 40) : null,
      documents_url: httpsLink(p.documents_url),
      winners: strings(p.winners, 10, 120),
      place: str(p.place, 80).trim() || null,
      first_seen_at: typeof p.first_seen_at === "string" && Number.isFinite(Date.parse(p.first_seen_at)) ? p.first_seen_at.slice(0, 40) : null,
      start_on: day(p.start_on),
      trades: strings(p.trades, 10, 40),
    }))
    .slice(0, 200);
}

function choicesFrom(raw: unknown): AlertChoices {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const codes = (v: unknown) => strings(v).filter((x) => /^[A-Za-z0-9_-]{2,20}$/.test(x));
  return { domains: codes(r.domains), regions: codes(r.regions) };
}

/** A town's name as the page accepts it: letters, spaces, hyphens and dots, nothing that could be markup. */
export function isCityName(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 2 && value.length <= 60 && /^\p{L}[\p{L} .'-]*$/u.test(value.trim());
}

const cityList = (v: unknown, max = 50) => (Array.isArray(v) ? [...new Set(v.filter(isCityName).map((x) => x.trim()))].slice(0, max) : []);

function cityOptionsFrom(raw: unknown): CityOption[] {
  return (Array.isArray(raw) ? raw : [])
    .filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === "object" && isCityName((o as { name?: unknown }).name))
    .map((o) => ({ name: String(o.name).trim(), count: typeof o.count === "number" && Number.isFinite(o.count) && o.count > 0 ? Math.round(o.count) : 0 }))
    .slice(0, 80);
}

function cityQuestionFrom(raw: unknown): CityQuestion | null {
  const r = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!r) return null;
  const cities = cityList(r.cities, 5);
  const county = str(r.county, 60).trim();
  return cities.length && county ? { cities, county } : null;
}

/** Our contact person, with a photo only over https and a phone only as digits, spaces and a plus. */
function contactPersonFrom(raw: unknown): ContactPerson | null {
  const r = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  const name = str(r?.name, 120).trim();
  if (!r || !name) return null;
  const phone = str(r.phone, 24).trim();
  return { name, role: str(r.role, 80).trim(), phone: /^\+?[0-9 ]{5,20}$/.test(phone) ? phone : "", avatar_url: httpsLink(r.avatar_url) };
}

function alertsFrom(a: Record<string, unknown>): Alerts {
  return {
    plan: planFrom(a.plan),
    free_until: day(a.free_until),
    projects_url: ownLink(a.projects_url),
    projects: projectsFrom(a.projects),
    choices: choicesFrom(a.choices),
    cities: cityList(a.cities),
    city_options: cityOptionsFrom(a.city_options),
    next_city_change: day(a.next_city_change),
    city_question: cityQuestionFrom(a.city_question),
    trial_until: day(a.trial_until),
    last_sent_at: typeof a.last_sent_at === "string" && Number.isFinite(Date.parse(a.last_sent_at)) ? a.last_sent_at.slice(0, 40) : null,
    settings: alertSettingsFrom(a.settings),
  };
}

function signerPersonFrom(v: unknown): SignerPerson | null {
  const o = (v && typeof v === "object" ? v : null) as Record<string, unknown> | null;
  const name = o ? str(o.name, 120) : "";
  return name ? { name, email: str(o?.email, 254) } : null;
}

/** ORDER 773: who signs and who approves payment, as the ATS sends them; null when it sends nothing. */
export function signerPayerFrom(v: unknown): SignerPayer | null {
  const o = (v && typeof v === "object" ? v : null) as Record<string, unknown> | null;
  return o ? { signer: signerPersonFrom(o.signer), approver: signerPersonFrom(o.approver) } : null;
}

/** ORDER 773: the firm's orders, bounded; a Confirm link only to our own app. */
export function ordersFrom(v: unknown): ClientOrder[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === "object")
    .map((o) => ({
      created_at: typeof o.created_at === "string" ? o.created_at : null,
      positions: (Array.isArray(o.positions) ? o.positions : [])
        .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === "object")
        .map((p) => ({
          number: typeof p.number === "number" ? p.number : 0,
          title: str(p.title, 200),
          line: str(p.line, 300),
          headcount: typeof p.headcount === "number" && Number.isFinite(p.headcount) ? p.headcount : null,
          confirmed_at: typeof p.confirmed_at === "string" ? p.confirmed_at : null,
          missing: p.missing === true,
        }))
        .slice(0, 50),
      confirm_url: ownLink(o.confirm_url),
    }))
    .filter((o) => o.positions.length > 0)
    .slice(0, 50);
}

/** ORDER 773: an order's state in a few words: confirmed, or how many positions wait for confirmation. */
export function orderStateNo(o: ClientOrder): string {
  const open = o.positions.filter((p) => !p.confirmed_at).length;
  if (!open) return "Bekreftet";
  if (open === o.positions.length) return "Venter på bekreftelse";
  return `${open} av ${o.positions.length} venter på bekreftelse`;
}

/** The ATS's answer as the page uses it, or null when it is not a page at all. */
export function profileFrom(raw: unknown): Profile | null {
  const r = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  const c = (r?.company && typeof r.company === "object" ? r.company : null) as Record<string, unknown> | null;
  const me = (r?.me && typeof r.me === "object" ? r.me : null) as Record<string, unknown> | null;
  if (!r || !c || !me || typeof c.name !== "string") return null;
  const list = (v: unknown) => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Record<string, unknown>[]) : []);
  const a = (r.alerts && typeof r.alerts === "object" ? r.alerts : null) as Record<string, unknown> | null;
  // An older ATS sends none of the three below; the page then shows them empty rather than failing.
  const t = (r.timesheets && typeof r.timesheets === "object" ? r.timesheets : null) as Record<string, unknown> | null;
  const inv = (r.invoices && typeof r.invoices === "object" ? r.invoices : null) as Record<string, unknown> | null;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const signedList = (v: unknown): SignedDocument[] =>
    list(v)
      .map((d) => ({ title: str(d.title, 200), signed_at: typeof d.signed_at === "string" ? d.signed_at : null, pdf_url: ownLink(d.pdf_url) }))
      .slice(0, 100);
  return {
    me: { email: str(me.email, 254), contact_id: typeof me.contact_id === "string" ? me.contact_id : null },
    company: {
      name: str(c.name),
      org_number: str(c.org_number, 20),
      address: str(c.address),
      postal_code: str(c.postal_code, 12),
      city: str(c.city, 80),
      phone: str(c.phone, 24),
      email: str(c.email, 254),
      billing_same_as_address: c.billing_same_as_address === true,
      billing_address: str(c.billing_address),
      billing_postal_code: str(c.billing_postal_code, 12),
      billing_city: str(c.billing_city, 80),
      invoice_email: str(c.invoice_email, 254),
      invoice_ehf: c.invoice_ehf === true,
      invoice_reference: str(c.invoice_reference, 120),
      website: str(c.website, 200),
      signer_payer: signerPayerFrom(c.signer_payer),
    },
    orders: ordersFrom(r.orders),
    contacts: list(r.contacts)
      .filter((k) => typeof k.id === "string")
      .map((k) => ({ id: String(k.id), full_name: str(k.full_name, 120), role: str(k.role, 80), email: str(k.email, 254), phone: str(k.phone, 24), mine: k.mine === true }))
      .slice(0, 100),
    alerts: a ? alertsFrom(a) : null,
    free_alerts: freeAlertsFrom(r.free_alerts),
    offers: list(r.offers)
      .map((o) => ({ number: str(o.number, 40), title: str(o.title, 120), state: str(o.state, 40), open: o.open === true, sent_at: typeof o.sent_at === "string" ? o.sent_at : null, url: ownLink(o.url) }))
      .slice(0, 50),
    documents: signedList(r.documents),
    timesheets: {
      waiting: list(t?.waiting)
        .map((w) => ({ title: str(w.title, 200), sent_at: typeof w.sent_at === "string" ? w.sent_at : null, url: ownLink(w.url) }))
        .slice(0, 50),
      signed: signedList(t?.signed),
    },
    invoices: {
      allowed: inv?.allowed === true,
      // Unless the ATS says plainly that the PDF can be fetched, it is treated as closed.
      pdf_requires_sign_in: inv?.pdf_requires_sign_in !== false,
      rows: list(inv?.rows)
        .filter((i) => typeof i.id === "number" && Number.isFinite(i.id))
        .map((i) => ({
          id: i.id as number,
          number: str(i.number, 20),
          date: day(i.date),
          due: day(i.due),
          amount: num(i.amount),
          outstanding: num(i.outstanding),
          state: str(i.state, 40),
          state_key: (i.state_key === "paid" || i.state_key === "overdue" || i.state_key === "credit" ? i.state_key : "open") as Invoice["state_key"],
          pdf_grant: typeof i.pdf_grant === "string" && /^[0-9a-z]{1,12}\.[0-9a-f]{40}$/.test(i.pdf_grant) ? i.pdf_grant : null,
        }))
        .slice(0, 200),
    },
    candidates: list(r.candidates)
      .map((k) => ({ title: str(k.title, 200), sent_at: typeof k.sent_at === "string" ? k.sent_at : null, state: str(k.state, 60), url: ownLink(k.url) }))
      .slice(0, 50),
    app: appStateFrom(r.app),
    security: securityFrom(r.security),
    recommend: recommendFrom(r.recommend),
    annonser: annonserFrom(r.annonser),
    signoff: signoffFrom(r.signoff),
    service: r.forsprang_service === "sourcing" ? "sourcing" : "staffing",
    messages: list(r.messages)
      .filter((m) => isMessageId(m.id) && typeof m.created_at === "string")
      .map((m) => ({
        id: String(m.id),
        subject: str(m.subject, 300),
        text: str(m.text, 20000),
        links: list(m.links)
          .map((l) => ({ label: str(l.label, 120), href: ownLink(l.href) }))
          .filter((l): l is { label: string; href: string } => Boolean(l.label && l.href))
          .slice(0, 12),
        created_at: String(m.created_at),
        read_at: typeof m.read_at === "string" ? m.read_at : null,
      }))
      .slice(0, 100),
    whats_new: list(r.whats_new)
      .filter((w) => isWhatsNewId(w.id))
      .map((w) => ({
        id: String(w.id),
        title: str(w.title, 160),
        detail: str(w.detail, 600),
        variants: Array.isArray(w.variants) ? w.variants.filter((v): v is string => typeof v === "string").map((v) => v.slice(0, 160)).slice(0, 6) : [],
        link: ownLink(w.link),
      }))
      .slice(0, 10),
    contact_person: contactPersonFrom(r.contact_person),
    hiring: hiringFrom(r.hiring),
  };
}

/** ORDER 273: the key state, read strictly; anything else is "unknown" and opens no key dialog. */
function securityFrom(raw: unknown): Profile["security"] {
  const r = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!r || typeof r.has_passkey !== "boolean") return null;
  const until = typeof r.prompt_dismissed_until === "string" && Number.isFinite(Date.parse(r.prompt_dismissed_until)) ? r.prompt_dismissed_until.slice(0, 40) : null;
  return { has_passkey: r.has_passkey, prompt_dismissed_until: until };
}

/** 912345678 as the register prints it: 912 345 678. */
export function orgNumberNo(raw: string): string {
  const d = raw.replace(/\D/g, "");
  return d.length === 9 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : raw.trim();
}

const nok = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 });
const dateNo = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function dayNo(iso: string | null): string {
  const ms = iso ? Date.parse(`${iso.slice(0, 10)}T12:00:00Z`) : NaN;
  return Number.isFinite(ms) ? dateNo.format(new Date(ms)) : "";
}

/** Where the project alerts stand, in two sentences: a heading and what follows. */
/** The free months offered to a firm we worked with (ORDER 50), whole and between 1 and 36, or null. */
export function freeAlertsFrom(v: unknown): { months: number } | null {
  const months = Number((v as { months?: unknown } | null)?.months);
  return Number.isInteger(months) && months >= 1 && months <= 36 ? { months } : null;
}

export function alertsWords(alerts: Alerts | null, freeMonths: number | null = null): { title: string; text: string } {
  const plan = alerts?.plan ?? null;
  // ORDER 101: a trial says it is a trial, never the old thank-you words.
  if (alerts?.trial_until && plan?.status !== "ended") {
    const trial = `Gratis prøveperiode til og med ${dayNo(alerts.trial_until)}.`;
    if (plan && plan.status === "free" && !plan.freeOnly && !plan.cancelled && plan.periodPrice > 0) {
      const price = `kr ${nok.format(Math.round(plan.periodPrice)).replace(/[  ]/g, " ")} ${plan.billing === "yearly" ? "per år" : "per kvartal"}`;
      return { title: "Gratis prøveperiode", text: `${trial} Deretter fortsetter abonnementet: ${price} uten merverdiavgift${plan.nextInvoiceOn ? `, første faktura ${dayNo(plan.nextInvoiceOn)}` : ""}.` };
    }
    return { title: "Gratis prøveperiode", text: trial };
  }
  if (!alerts && freeMonths)
    return { title: `Gratis prosjektvarsler i ${freeMonths === 1 ? "1 måned" : `${freeMonths} måneder`}`, text: "Som takk for samarbeidet. Varslene stopper av seg selv når perioden er over, uten faktura." };
  if (!alerts) return { title: "Ingen prosjektvarsler ennå", text: "Dere kan følge bygg- og anleggsprosjekter der dere jobber. Se prosjektkartet, eller ta kontakt med oss." };
  if (!plan) {
    return alerts.free_until
      ? { title: `Gratis til ${dayNo(alerts.free_until)}`, text: "Prosjektvarslene er gratis som takk for samarbeidet." }
      : { title: "Prosjektvarsler", text: "Dere får prosjektvarsler fra oss." };
  }
  const until = dayNo(plan.until);
  const price = `kr ${nok.format(Math.round(plan.periodPrice)).replace(/[  ]/g, " ")} ${plan.billing === "yearly" ? "per år" : "per kvartal"}`;
  if (plan.status === "ended") return { title: "Abonnementet er avsluttet", text: "Dere får ikke flere prosjektvarsler. Ta kontakt hvis dere vil starte igjen." };
  if (plan.freeOnly) return { title: `Gratis til ${until}`, text: "Abonnementet avsluttes da, uten faktura." };
  if (plan.cancelled) return { title: `Abonnementet avsluttes ${until}`, text: "Dere har sagt opp. Dere får varsler frem til da, og det kommer ingen ny faktura." };
  if (plan.status === "free") return { title: `Gratis til ${until}`, text: `Deretter fortsetter abonnementet: ${price} uten merverdiavgift, første faktura ${dayNo(plan.nextInvoiceOn)}.` };
  return { title: `Betalt til ${until}`, text: `Abonnementet fornyes ${dayNo(plan.nextInvoiceOn)} for ${price} uten merverdiavgift, hvis dere ikke sier opp før.` };
}

/** One line for an address: the street, then the postcode and town. */
export function addressLine(street: string, postcode: string, town: string): string {
  return [street.trim(), [postcode.trim(), town.trim()].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

// ---------------------------------------------------------------------------
// The page in sections, one on screen at a time.
// ---------------------------------------------------------------------------

/**
 * The owner's word on the first version, 30 September 2026: everything on one
 * sheet was mixed together; it has to be well divided so it does not confuse.
 * So the page is sections, each with a name, one line that says what it is,
 * and nothing of another section in it.
 *
 * The same day the timesheets, the invoices and the candidates came onto the
 * page ("da fa le acum"), each as a section of its own. With nine of them the
 * list is in two groups: what the firm is, and what passes between us.
 * "Fakturaopplysninger" is where invoices are sent; "Fakturaer" is the
 * invoices themselves. They are two sections because they are two questions.
 */
export type SectionKey = "bestillinger" | "annonser" | "firma" | "fakturaopplysninger" | "kontakter" | "meldinger" | "kandidater" | "tilbud" | "timelister" | "fakturaer" | "dokumenter" | "varsler" | "ansetter" | "innlogging";

export type SectionGroup = "firmaet" | "samarbeidet";
// ORDER 273: what passes between us first, with Prosjektvarsler at its top; the firm under it.
export const SECTION_GROUPS: { key: SectionGroup; label: string }[] = [
  { key: "samarbeidet", label: "Samarbeidet med oss" },
  { key: "firmaet", label: "Firmaet" },
];

/**
 * ORDER 273 (12 November 2026): the order of the iOS Settings list. `rare`
 * sections sit under "Mer" on a phone, so its home list stays one screen.
 */
export const SECTIONS: { key: SectionKey; group: SectionGroup; label: string; about: string; rare?: boolean }[] = [
  // ORDER 276: first, as on the board "Min side - Annonser"; only in the list for a firm with adverts on JobbOS (visibleSections).
  // ORDER 773: the orders the firm gave us, first while there are any (visibleSections).
  { key: "bestillinger", group: "samarbeidet", label: "Bestillinger", about: "Bestillingene dere har gitt oss, med stillingene og hvor de står." },
  { key: "annonser", group: "samarbeidet", label: "Annonser", about: "Stillingsannonsene firmaet har på jobbtavlen vår." },
  // His order, 9 November 2026: Prosjektvarsler first under Samarbeidet med oss, Bedrifter som ansetter second.
  { key: "varsler", group: "samarbeidet", label: "Prosjektvarsler", about: "Varslene om bygg- og anleggsprosjekter, og abonnementet." },
  // ORDER 157: only in the list for a person with hiring alerts (visibleSections).
  { key: "ansetter", group: "samarbeidet", label: "Bedrifter som ansetter", about: "Firmaer som ansetter i fylkene og fagene deres." },
  { key: "tilbud", group: "samarbeidet", label: "Tilbud", about: "Tilbud fra oss til deg: de som venter på svar, og de som er besvart." },
  { key: "kandidater", group: "samarbeidet", label: "Kandidater", about: "Kandidatene vi har presentert for deg.", rare: true },
  { key: "timelister", group: "samarbeidet", label: "Timelister", about: "Timelistene du skal signere, og de du har signert.", rare: true },
  // ORDER 236: what our e-mails announce; the e-mail itself only says a message is waiting.
  { key: "meldinger", group: "samarbeidet", label: "Meldinger", about: "Meldingene fra oss til deg. Alt blir liggende her." },
  { key: "fakturaer", group: "samarbeidet", label: "Fakturaer", about: "Fakturaene fra oss til firmaet, med status.", rare: true },
  { key: "firma", group: "firmaet", label: "Firma", about: "Opplysningene vi har om firmaet deres." },
  { key: "fakturaopplysninger", group: "firmaet", label: "Faktura", about: "Hvor og hvordan fakturaene fra oss sendes.", rare: true },
  { key: "kontakter", group: "firmaet", label: "Kontaktpersoner", about: "Personene vi kan kontakte hos dere.", rare: true },
  { key: "dokumenter", group: "firmaet", label: "Signerte dokumenter", about: "Avtaler og tilbud du har signert hos oss, som PDF.", rare: true },
  // ORDER 273: the passkeys, moved out of Firma.
  { key: "innlogging", group: "firmaet", label: "Innlogging", about: "Logg inn med fingeravtrykk, ansikt eller PIN på denne enheten." },
];

/** The sections this person's list shows: "Bedrifter som ansetter" only with hiring alerts, "Annonser" only with adverts on JobbOS. */
export function visibleSections(p: Pick<Profile, "hiring"> & Partial<Pick<Profile, "annonser" | "orders">>): typeof SECTIONS {
  return SECTIONS.filter(
    (s) => (s.key !== "ansetter" || p.hiring !== null) && (s.key !== "annonser" || (p.annonser ?? null) !== null) && (s.key !== "bestillinger" || (p.orders ?? []).length > 0),
  );
}

/** The section an address asks for (#fakturaer), or null for anything else, a dialog's hash included. */
export function sectionFromHash(hash: string): SectionKey | null {
  // ORDER 273: "#varsler/<id>" and "#varsler/innstillinger" are still the alerts section.
  const key = hash.replace(/^#/, "").split("/")[0];
  // A link made before the invoice details got their longer name.
  if (key === "faktura") return "fakturaopplysninger";
  return SECTIONS.some((s) => s.key === key) ? (key as SectionKey) : null;
}

const count = (n: number, one: string, many: string, none: string) => (n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${many}`);

/** A few words under a section's name in the list, so the list already says where things stand. */
export function sectionHint(key: SectionKey, p: Profile): string {
  if (key === "annonser") return p.annonser ? annonserHint(p.annonser) : "";
  if (key === "bestillinger") return p.orders.some((o) => o.confirm_url) ? "Venter på bekreftelse" : count(p.orders.length, "bestilling", "bestillinger", "Ingen ennå");
  if (key === "firma") return p.company.city || "Adresse og kontakt";
  if (key === "fakturaopplysninger") return p.company.invoice_ehf ? "EHF" : p.company.invoice_email ? "På e-post" : "Ikke oppgitt";
  if (key === "kontakter") return count(p.contacts.length, "person", "personer", "Ingen registrert");
  if (key === "innlogging") return p.security?.has_passkey ? "Passkey aktivert" : "Passkey ikke aktivert";
  if (key === "meldinger") {
    const unread = unreadMessages(p);
    return unread ? count(unread, "ny melding", "nye meldinger", "") : count(p.messages.length, "melding", "meldinger", "Ingen ennå");
  }
  if (key === "kandidater") return count(p.candidates.length, "presentasjon", "presentasjoner", "Ingen ennå");
  if (key === "varsler") {
    const plan = p.alerts?.plan ?? null;
    if (!p.alerts) return "Ikke aktivt";
    if (p.alerts.trial_until && plan?.status !== "ended") return "Gratis prøveperiode";
    if (!plan) return "Gratis";
    if (plan.status === "ended") return "Avsluttet";
    if (plan.cancelled || plan.freeOnly) return "Avsluttes";
    return plan.status === "paid" ? "Betalt" : "Gratis";
  }
  if (key === "ansetter") {
    const h = p.hiring;
    if (!h) return "";
    if (!h.terms.accepted) return h.terms.ready ? "Godta vilkårene" : "Åpnes snart";
    if (h.subscription.tier === "basis") return "Basis";
    return count(h.rows.length, "bedrift", "bedrifter", "Ingen ennå");
  }
  if (key === "tilbud") {
    const open = p.offers.filter((o) => o.open).length;
    return open === 0 ? (p.offers.length ? "Ingen venter på svar" : "Ingen tilbud") : open === 1 ? "1 venter på svar" : `${open} venter på svar`;
  }
  if (key === "timelister") {
    const waiting = p.timesheets.waiting.length;
    return waiting ? count(waiting, "venter på signatur", "venter på signatur", "") : count(p.timesheets.signed.length, "signert", "signerte", "Ingen ennå");
  }
  if (key === "fakturaer") {
    if (!p.invoices.allowed) return "For fakturaadressen";
    const unpaid = p.invoices.rows.filter((i) => i.state_key === "open" || i.state_key === "overdue").length;
    return unpaid ? count(unpaid, "ubetalt", "ubetalte", "") : p.invoices.rows.length ? "Alle betalt" : "Ingen ennå";
  }
  return count(p.documents.length, "dokument", "dokumenter", "Ingen ennå");
}

/** An amount as an invoice prints it: kr 12 500,00. */
export function kronerNo(amount: number): string {
  return `kr ${new Intl.NumberFormat("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount).replace(/[\u00a0\u202f]/g, " ")}`;
}

// ---------------------------------------------------------------------------
// ORDER 100 (13 October 2026): "Planlegg bemanning med oss", and the source line.
// ---------------------------------------------------------------------------

/**
 * Where the projects come from, in the smallest print on the page (his words:
 * "si sa nu fie scris mare ci mai mic decat mic"), under the project list: the
 * disclaimer of the final design (13 October 2026) with Doffin in its middle.
 * Not a link, not highlighted. It is never in an e-mail.
 */
export const PROJECT_SOURCE_LINE =
  "Oversikten er ment som et hjelpemiddel og kan inneholde feil eller mangler. Prosjektene er offentlige kunngjøringer hentet fra Doffin, og oppdragsgiver kan endre dem etter at de vises her. Kontroller alltid frister og vilkår i selve konkurransen før dere gir tilbud. ArbeidMatch Norge AS er ikke part i konkurransene.";

/** ORDER 302: the contact time is RecOS's; without it the line ends at "tar kontakt". */
export function planConfirmation(days: number | null): string {
  const when = arbeidsdager(days);
  return when ? `Takk. Vi har fått forespørselen og tar kontakt innen ${when}.` : "Takk. Vi har fått forespørselen og tar kontakt.";
}

/** What a link asks Min side to open: ?plan=1 the staffing request, ?alerts=1 the project alerts. */
export function intentFromSearch(search: string): "plan" | "alerts" | null {
  const q = new URLSearchParams(search);
  if (q.get("plan") === "1") return "plan";
  if (q.get("alerts") === "1") return "alerts";
  return null;
}

/** The trade and place the staffing request opens with: the subscription's fields and counties, in Norwegian. */
export function staffingPrefill(alerts: Alerts | null): { trade: string; place: string } {
  const domains = (alerts?.choices?.domains ?? []).filter(isDomainKey).map((d) => domainLabel(d, "no"));
  const regions = [...new Set((alerts?.choices?.regions ?? []).map((r) => NORWAY_REGIONS[r]).filter((x): x is string => Boolean(x)))];
  return { trade: domains.slice(0, 3).join(", "), place: regions.slice(0, 3).join(", ") };
}

export type StaffingPrefill = { trade: string; place: string; note?: string };

/** ORDER 273: the four finishing trades in Norwegian. */
export const FINISHING_TRADE_NO: Record<string, string> = { painting: "Maling", carpentry: "Tømrer", floors: "Gulv og flis", glazing: "Glass" };

/**
 * "Be om folk" on one project (ORDER 101): the request opens with the
 * project's own trades in Norwegian, its town, and its title in the note. What
 * the project does not say comes from the subscription's choices.
 */
export function projectPrefill(p: MinSideProject, alerts: Alerts | null): Required<StaffingPrefill> {
  const base = staffingPrefill(alerts);
  // ORDER 273: a finishing project names its own trade (Maling, Tømrer ...), not the whole of finishing.
  const own = (p.trades ?? []).map((t) => FINISHING_TRADE_NO[t]).filter((x): x is string => Boolean(x));
  const trades = own.length ? own : p.domains.filter(isDomainKey).map((d) => domainLabel(d, "no"));
  return { trade: trades.length ? trades.slice(0, 3).join(", ") : base.trade, place: p.place ?? base.place, note: `Prosjekt: ${p.title}`.slice(0, 1000) };
}

// ---------------------------------------------------------------------------
// ORDER 101 (13 October 2026): the list follows the towns, the stage and the
// unknown-place toggle, and the count follows the list.
// ---------------------------------------------------------------------------

export type MinSideStage = "planned" | "tender" | "closed" | "awarded";

/** A tender past its deadline waits for the award: a stage of its own on the page. */
export function projectStage(p: Pick<MinSideProject, "stage" | "deadline_at">, now: number): MinSideStage {
  if (p.stage === "tender" && p.deadline_at && Date.parse(p.deadline_at) < now) return "closed";
  return p.stage;
}

export type ProjectFilter = { cities: string[]; stages: MinSideStage[]; showUnknown: boolean; now: number };

/**
 * The projects the page shows. Chosen towns keep the projects in them and the
 * ones with no known place (those stay, marked, unless the toggle hides them).
 * No town chosen is the whole county. No stage chosen is every stage.
 */
export function visibleProjects(projects: MinSideProject[], f: ProjectFilter): MinSideProject[] {
  const towns = new Set(f.cities.map((c) => c.toLocaleLowerCase("nb")));
  return projects.filter((p) => {
    if (!p.place) {
      if (!f.showUnknown) return false;
    } else if (towns.size && !towns.has(p.place.toLocaleLowerCase("nb"))) return false;
    return !f.stages.length || f.stages.includes(projectStage(p, f.now));
  });
}

/** "3 prosjekter i Trondheim og Malvik": always a whole number, from the list as it is filtered. */
export function projectCountLine(count: number, cities: string[]): string {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  const words = n === 1 ? "1 prosjekt" : `${n} prosjekter`;
  if (!cities.length) return words;
  const towns = cities.length === 1 ? cities[0] : `${cities.slice(0, -1).join(", ")} og ${cities[cities.length - 1]}`;
  return `${words} i ${towns}`;
}

/** The bodies Min side posts for the towns and for the one-time question. */
export function alertCitiesRequest(cities: string[]): { action: "alert_cities"; cities: string[] } {
  return { action: "alert_cities", cities: cityList(cities) };
}
export function cityQuestionRequest(answer: "yes" | "no"): { action: "city_question"; answer: "yes" | "no" } {
  return { action: "city_question", answer };
}

/** A phone number as a tel: link wants it: the plus and the digits. */
export function telHref(phone: string): string | null {
  const digits = phone.replace(/[^0-9+]/g, "");
  return /^\+?[0-9]{5,15}$/.test(digits) ? `tel:${digits}` : null;
}

// ---------------------------------------------------------------------------
// ORDER 157 (October 2026): Bedrifter som ansetter, the hiring alerts. The
// firms that hire in the client's counties and trades, behind terms the client
// accepts first; the full lead card is Premium, Basis shows the list locked.
// ---------------------------------------------------------------------------

export type HiringTier = "basis" | "premium";
/** ORDER 235: the outcome marks beside new and contacted: Ringt, Møte avtalt, Ny kunde, Ikke aktuell. */
export const HIRING_STATUSES = ["new", "contacted", "called", "meeting", "won", "not_relevant"] as const;
export type HiringStatus = (typeof HIRING_STATUSES)[number];
export function isHiringStatus(v: unknown): v is HiringStatus {
  return typeof v === "string" && (HIRING_STATUSES as readonly string[]).includes(v);
}

/** Terms as the ATS sends them to be read and accepted. */
export type TermsText = { title: string; paragraphs: string[]; version: string; consent: string };
export type HiringTerms = TermsText & { accepted: boolean; ready: boolean };

export type HiringSubscription = { status: string; counties: string[]; trades: string[]; free_until: string | null; tier: HiringTier; frequency: string };

export type HiringRow = {
  orgnr: string;
  name: string;
  town: string | null;
  county: string | null;
  county_name: string | null;
  trades: string[];
  trade_names: string[];
  positions: number;
  published: string | null;
  status: HiringStatus;
  /** Null in Basis. */
  behov: string | null;
  /** Null in Basis, and when the firm did not say. */
  english_ok: boolean | null;
  won: string | null;
  note: string | null;
  follow_up_on: string | null;
  opened: boolean;
  /** ORDER 170: the client follows this firm. */
  watched: boolean;
  /** ORDER 181: why the firm is on the list: "Ny bedrift", "Nye stillinger: Elektrikere (1)" or "Vant kontrakt"; "Anbefalt av ArbeidMatch" for a firm we sent (ORDER 230). */
  label: string | null;
  /** ORDER 230: why ArbeidMatch recommends this firm, one line, on a firm we sent by hand; null on every other row. */
  recommended: string | null;
  /** ORDER 244: "Sannsynlig å ansette snart", our estimate from the firm's own adverts, when high or medium; null otherwise. */
  hiring_soon: "high" | "medium" | null;
  /** ORDER 235: "Ikke fylt", the firm's own hiring for one role has not succeeded, as a fact in numbers; null in Basis and when none holds. */
  ikke_fylt: string | null;
  /** ORDER 249: the firm is hiring on Indeed: the link to that advert, shown as the chip "Indeed"; never the advert's title or text. */
  indeed_link: string | null;
};

/** ORDER 235: one of today's "Ring i dag" firms, as the ATS cut it from the client's own list. */
export type HiringRingCard = {
  orgnr: string;
  name: string;
  town: string | null;
  county_name: string | null;
  trade_names: string[];
  reason: string | null;
  ikke_fylt: string | null;
  /** Written from the facts above only, and checked against them; null when none held. */
  opener: string | null;
  status: HiringStatus;
  rank: number;
};

export type HiringRing = { title: string; day: string; source: string; cards: HiringRingCard[]; daily_alert: boolean };

/**
 * ORDER 220: an advert of a staffing agency, in its own tab. Market information, never a lead:
 * no status, no follow, no request for people.
 */
export type HiringAgencyRow = {
  orgnr: string;
  name: string;
  town: string | null;
  county_name: string | null;
  trade_names: string[];
  positions: number;
  published: string | null;
  /** The advert names no employer: the agency hires for a client it does not name. */
  client_not_named: boolean;
};

/** "Om bedriften" of an agency row, Premium only: what the register holds, no lead state. */
export type HiringAgencyCard = HiringAgencyRow & { address: string | null; website: string | null; industry: string | null; employees: number | null };

/** The full lead card, Premium only. */
/** ORDER 244: the firm card the ATS writes in Norwegian; Min side only draws it. */
export type FirmCardRow = { label: string; value: string; tone: "danger" | null; href: string | null };
export type FirmCardSection = { key: string; title: string; source: string; rows: FirmCardRow[]; bars: { month: string; adverts: number }[] };
export type FirmCardNo = { sections: FirmCardSection[]; footer: string };

/** ORDER 252: the firm's GENERAL contact from the public register, Premium only; a null field is not on file. Never a person. */
export type HiringContact = { phone: string | null; email: string | null; website: string | null; address: string | null };

export type HiringCard = HiringRow & { address: string | null; website: string | null; industry: string | null; employees: number | null; recruits: string | null; firm: FirmCardNo | null; contact: HiringContact | null };

export type HiringProjectRow = { id: string; title: string; county: string | null; stage: string };
export type HiringProjects = {
  count: number;
  won_count: number;
  counties: string[];
  rows: HiringProjectRow[];
  request: { sent_at: string; status: string } | null;
  terms: TermsText;
  terms_accepted: boolean;
  email: string;
};

export type Hiring = {
  subscription: HiringSubscription;
  terms: HiringTerms;
  /** Empty until the terms are accepted. */
  rows: HiringRow[];
  /** ORDER 220: the adverts of staffing agencies, the tab "Via bemanningsbyrå"; never among the firms hiring. */
  agency_rows: HiringAgencyRow[];
  last_viewed_at: string | null;
  filters: { counties: { code: string; name: string }[]; trades: { key: string; name: string }[] };
  /** Null when the firm already has project alerts, or before the terms are accepted. */
  projects: HiringProjects | null;
  /** ORDER 170: what the client receives, when and to whom, and his own firms; null until the terms are accepted. */
  prefs: HiringPrefs | null;
  /** ORDER 171: "Bekreft og start", non-null exactly when the terms are not accepted and are ready. */
  confirm: HiringConfirm | null;
  /** ORDER 171: for a client who accepted older terms, a sentence shown once with "OK". */
  beta_notice: string | null;
  /** ORDER 181: whether a paid plan can be chosen yet, and the billing it starts with. */
  plans: HiringPlans;
  /** ORDER 235: "Ring i dag", today's three firms to call; null in Basis, before the terms, or from an older ATS. */
  ring: HiringRing | null;
};

// ORDER 171: the one screen an invited client confirms himself and the terms on.
// ORDER 181: it also asks what he receives (trades, counties, how often, only new),
// and no longer asks for billing, which waits for a paid plan (HiringPlans).

export type HiringDelivery = "email" | "ehf";
export type HiringOption = { code: string; name: string };
export type HiringTradeOption = { key: string; name: string };
/** ORDER 234: an occupation area, every occupation in it, with our trades under it as the finer choice. */
export type HiringAreaOption = { key: string; name: string; trades: HiringTradeOption[] };

/** What the confirm screen sets for the alerts; the four controls of "Hva vil du motta". */
export type HiringConfirmReceive = { counties: string[]; trades: string[]; frequency: HiringFrequency; only_new: boolean };

export type HiringConfirm = {
  person: { full_name: string; role: string; email: string };
  /** Shown read-only with his details. */
  company: { name: string; org_number: string | null };
  /** The prefill: the owner's suggestion, else the firm's own county, else nothing. */
  receive: HiringConfirmReceive & { suggested: boolean };
  options: { counties: HiringOption[]; trades: HiringTradeOption[]; areas: HiringAreaOption[] };
  /** "Treff nå" for the prefill. */
  matches: number;
  /** The beta sentence, the label of the second box. */
  beta: string;
};

/** What the client has on the screen: his details as he edits them, what he receives, and the two boxes. */
export type HiringConfirmValues = {
  full_name: string;
  role: string;
  email: string;
  trades: string[];
  counties: string[];
  frequency: HiringFrequency;
  only_new: boolean;
  accept_terms: boolean;
  accept_beta: boolean;
};

const CONFIRM_EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
/** The most trades or counties one choice may hold, the same bound as the settings. */
export const RECEIVE_MAX = 20;

/** The screen's starting values, from what the ATS holds; both boxes unticked. */
export function hiringConfirmValues(c: HiringConfirm): HiringConfirmValues {
  return {
    full_name: c.person.full_name,
    role: c.person.role,
    email: c.person.email,
    trades: [...c.receive.trades],
    counties: [...c.receive.counties],
    frequency: c.receive.frequency,
    only_new: c.receive.only_new,
    accept_terms: false,
    accept_beta: false,
  };
}

/**
 * The first thing still missing before "Godta og start" can send, with the
 * words shown under its field; null when nothing is. The button is never
 * greyed out: on 5 November 2026 an invited client (RMB) ticked the terms,
 * pressed, and nothing happened, because no trade and no county were chosen
 * and the disabled button said nothing. A press now names what is missing.
 */
export function hiringConfirmMissing(v: HiringConfirmValues): { field: string; message: string } | null {
  if (v.full_name.trim().length < 2) return { field: "full_name", message: "Skriv fullt navn." };
  if (!CONFIRM_EMAIL.test(v.email.trim())) return { field: "email", message: "Skriv e-posten på jobb, for eksempel navn@firma.no." };
  if (v.trades.length < 1) return { field: "trades", message: "Velg minst ett yrkesområde." };
  if (v.counties.length < 1) return { field: "counties", message: "Velg minst ett fylke." };
  if (!v.accept_terms) return { field: "accept_terms", message: "Godta vilkårene for å starte." };
  if (!v.accept_beta) return { field: "accept_beta", message: "Bekreft at tjenesten er i betatest." };
  return null;
}

/** Whether "Godta og start" sends: every rule of the screen, checked in one place. */
export function hiringConfirmReady(v: HiringConfirmValues): boolean {
  return hiringConfirmMissing(v) === null;
}

/** The hiring_confirm body as the page sends it. */
export function hiringConfirmBody(v: HiringConfirmValues): Record<string, unknown> {
  return {
    action: "hiring_confirm",
    person: { full_name: v.full_name.trim(), role: v.role.trim(), email: v.email.trim() },
    receive: { trades: v.trades, counties: v.counties, frequency: v.frequency, only_new: v.only_new },
    accept_terms: v.accept_terms,
    accept_beta: v.accept_beta,
  };
}

/** The live count's request for the choice on screen. */
export function hiringConfirmCountBody(v: Pick<HiringConfirmValues, "counties" | "trades">): Record<string, unknown> {
  return { action: "hiring_confirm_count", counties: v.counties, trades: v.trades };
}

/** The number in the answer to hiring_confirm_count, or null when it is not one. */
export function confirmMatchesFrom(data: unknown): number | null {
  const n = obj(data)?.matches;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

const frequencyOf = (v: unknown): HiringFrequency => (v === "daily" || v === "monthly" ? v : "weekly");

function hiringConfirmFrom(raw: unknown): HiringConfirm | null {
  const r = obj(raw);
  const p = obj(r?.person);
  const c = obj(r?.company);
  if (!r || !p || !c) return null;
  const org = str(c.org_number, 20).replace(/\s/g, "");
  const rc = obj(r.receive) ?? {};
  const o = obj(r.options) ?? {};
  const counties = countyOptions(o.counties);
  const trades = tradeOptions(o.trades);
  const areas = areaOptions(o.areas);
  // Only what can be shown as a chip is kept as chosen.
  const countyCodes = new Set(counties.map((x) => x.code));
  const tradeKeys = new Set([...trades, ...areas, ...areas.flatMap((a) => a.trades)].map((x) => x.key));
  return {
    person: { full_name: str(p.full_name, 120), role: str(p.role, 80), email: str(p.email, 254) },
    company: { name: str(c.name, 200).trim(), org_number: org || null },
    receive: {
      counties: [...new Set(strings(rc.counties, 30, 10))].filter((x) => countyCodes.has(x)).slice(0, RECEIVE_MAX),
      trades: [...new Set(strings(rc.trades, 60, 40))].filter((x) => tradeKeys.has(x)).slice(0, RECEIVE_MAX),
      frequency: frequencyOf(rc.frequency),
      only_new: rc.only_new === true,
      suggested: rc.suggested === true,
    },
    options: { counties, trades, areas },
    matches: wholeOrZero(r.matches),
    beta: str(r.beta, 600).trim() || "Jeg forstår at tjenesten er i beta",
  };
}

// ORDER 181: billing is asked only when a paid plan starts, and no plan before 1 January 2027.

/** The firm's invoicing as the ATS holds it, prefilled on "Fakturering". */
export type HiringBilling = {
  name: string;
  org_number: string | null;
  address: string;
  postal_code: string;
  city: string;
  billing_same_as_address: boolean;
  billing_address: string;
  billing_postal_code: string;
  billing_city: string;
  delivery: HiringDelivery | null;
  invoice_email: string;
  /** The invoice e-mail on file is shown read-only; it cannot be changed from the link. */
  invoice_email_locked: boolean;
};

export type HiringPlans = {
  /** False until the plans open (1 January 2027): no Premium button, one quiet line instead. */
  open: boolean;
  opens_on: string | null;
  /** The firm has no invoice delivery on file: Premium asks "Fakturering" first. */
  billing_needed: boolean;
  billing: HiringBilling | null;
};

/** The plans closed, as an ATS that says nothing about them is read. */
export const PLANS_CLOSED: HiringPlans = { open: false, opens_on: null, billing_needed: false, billing: null };
/** ORDER 302: the day is RecOS's hiring_plans_from; with no value the line is not shown (null). */
export function plansClosedLine(iso: string | null): string | null {
  const day = dayMonthNo(iso);
  return day ? `Fra ${day} velger dere abonnement.` : null;
}

export const NO_BILLING: HiringBilling = {
  name: "",
  org_number: null,
  address: "",
  postal_code: "",
  city: "",
  billing_same_as_address: true,
  billing_address: "",
  billing_postal_code: "",
  billing_city: "",
  delivery: null,
  invoice_email: "",
  invoice_email_locked: false,
};

/** What the client has on "Fakturering". */
export type HiringBillingValues = {
  billing_same_as_address: boolean;
  billing_address: string;
  billing_postal_code: string;
  billing_city: string;
  delivery: HiringDelivery | null;
  invoice_email: string;
};

function hiringBillingFrom(raw: unknown): HiringBilling | null {
  const c = obj(raw);
  if (!c) return null;
  const org = str(c.org_number, 20).replace(/\s/g, "");
  return {
    name: str(c.name, 200).trim(),
    org_number: org || null,
    address: str(c.address, 200),
    postal_code: str(c.postal_code, 12),
    city: str(c.city, 80),
    billing_same_as_address: c.billing_same_as_address !== false,
    billing_address: str(c.billing_address, 200),
    billing_postal_code: str(c.billing_postal_code, 12),
    billing_city: str(c.billing_city, 80),
    delivery: c.delivery === "email" || c.delivery === "ehf" ? c.delivery : null,
    invoice_email: str(c.invoice_email, 254),
    invoice_email_locked: c.invoice_email_locked === true,
  };
}

/** The plans part of the ATS's answer; absent or malformed reads as closed. */
export function hiringPlansFrom(raw: unknown): HiringPlans {
  const r = obj(raw);
  if (!r) return PLANS_CLOSED;
  return { open: r.open === true, opens_on: day(r.opens_on)?.slice(0, 10) ?? null, billing_needed: r.billing_needed === true, billing: hiringBillingFrom(r.billing) };
}

/** EHF needs the firm's 9-digit organisation number as its address. */
export function hasEhfAddress(b: Pick<HiringBilling, "org_number">): boolean {
  return Boolean(b.org_number && ORGNR.test(b.org_number));
}

/** The starting values of "Fakturering", from what the ATS holds. */
export function hiringBillingValues(b: HiringBilling): HiringBillingValues {
  return {
    billing_same_as_address: b.billing_same_as_address,
    billing_address: b.billing_address,
    billing_postal_code: b.billing_postal_code,
    billing_city: b.billing_city,
    delivery: b.delivery === "ehf" && !hasEhfAddress(b) ? null : b.delivery,
    invoice_email: b.invoice_email,
  };
}

/** Whether "Fakturering" may be sent: the rules of ORDER 171's billing block. */
export function hiringBillingReady(v: HiringBillingValues, b: HiringBilling): boolean {
  if (v.delivery === null) return false;
  if (v.delivery === "ehf" && !hasEhfAddress(b)) return false;
  if (v.delivery === "email" && !CONFIRM_EMAIL.test(v.invoice_email.trim())) return false;
  if (!v.billing_same_as_address && (!v.billing_address.trim() || !v.billing_postal_code.trim())) return false;
  return true;
}

/** The billing part of hiring_premium. */
export function hiringBillingBody(v: HiringBillingValues): Record<string, unknown> {
  return {
    delivery: v.delivery,
    invoice_email: v.invoice_email.trim(),
    billing_same_as_address: v.billing_same_as_address,
    billing_address: v.billing_address.trim(),
    billing_postal_code: v.billing_postal_code.trim(),
    billing_city: v.billing_city.trim(),
  };
}

// ORDER 170: the client's own settings for the hiring alerts.

export type HiringSignal = "adverts" | "won" | "both";
export type HiringFrequency = "daily" | "weekly" | "monthly";
export type HiringRecipient = { id: string | null; email: string; name: string | null; primary: boolean };
export type HiringFirmRef = { orgnr: string; name: string; added_at: string | null };
export type HiringLetterRef = { id: string; sent_at: string | null; firm_count: number; kind: "weekly" | "watch"; subject: string | null };
export type HiringLetter = { id: string; sent_at: string | null; subject: string | null; html: string; firm_count: number };

export type HiringPrefs = {
  set_by_client_at: string | null;
  receive: {
    counties: string[];
    trades: string[];
    towns: string[];
    radius_km: number | null;
    base_known: boolean;
    min_employees: number | null;
    max_employees: number | null;
    signal: HiringSignal;
    only_new: boolean;
  };
  /** daily_alert (ORDER 235): "Daglig varsel" for Ring i dag, off by default. */
  when: { frequency: HiringFrequency; weekday: number; hour: number; language: "no" | "en"; paused_until: string | null; daily_alert: boolean; recipients: HiringRecipient[] };
  firms: { watch: HiringFirmRef[]; hidden: HiringFirmRef[]; archive: HiringLetterRef[] };
  options: {
    counties: { code: string; name: string }[];
    trades: { key: string; name: string }[];
    /** ORDER 234: every occupation area, our trades under theirs; empty from an ATS before it. */
    areas: HiringAreaOption[];
    towns: string[];
    radius_km: number[];
    hours: [number, number];
    max_recipients: number;
    pause_max_days: number;
    /** 1 on Basis, null on Premium (no limit). */
    county_limit: number | null;
  };
  /** "Treff nå": the firms on the list with every choice applied. */
  matches: number;
};

const COUNTY_CODE = /^NO[0-9A-Z]{3}$/;
const TRADE_KEY = /^[a-z0-9_]{2,40}$/;
const ORGNR = /^\d{9}$/;
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const objs = (v: unknown) => (Array.isArray(v) ? v.map(obj).filter((x): x is Record<string, unknown> => x !== null) : []);
const textOrNull = (v: unknown, max: number) => str(v, max).trim() || null;
const isoOrNull = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v.slice(0, 40) : null);
const wholeOrZero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

/** ORDER 249: an https link to an advert on Indeed, or null; no other address is kept. */
export function indeedLinkOrNull(v: unknown): string | null {
  try {
    const u = new URL(str(v, 2000).trim());
    return u.protocol === "https:" && /(^|\.)indeed\.com$/i.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

function termsTextFrom(r: Record<string, unknown> | null): TermsText {
  return {
    title: str(r?.title, 200).trim() || "Vilkår",
    paragraphs: strings(r?.paragraphs, 60, 4000),
    version: str(r?.version, 40),
    consent: str(r?.consent, 300).trim() || "Jeg har lest og godtar vilkårene",
  };
}

function hiringRowFrom(r: Record<string, unknown>): HiringRow | null {
  const orgnr = str(r.orgnr, 20).replace(/\s/g, "");
  const name = str(r.name, 200).trim();
  if (!ORGNR.test(orgnr) || !name) return null;
  const county = str(r.county, 10);
  return {
    orgnr,
    name,
    town: textOrNull(r.town, 80),
    county: COUNTY_CODE.test(county) ? county : null,
    county_name: textOrNull(r.county_name, 80),
    trades: strings(r.trades, 20, 40).filter((t) => TRADE_KEY.test(t)),
    trade_names: strings(r.trade_names, 20, 80),
    positions: wholeOrZero(r.positions),
    published: isoOrNull(r.published),
    status: isHiringStatus(r.status) ? r.status : "new",
    behov: textOrNull(r.behov, 300),
    english_ok: typeof r.english_ok === "boolean" ? r.english_ok : null,
    won: textOrNull(r.won, 200),
    note: textOrNull(r.note, 2000),
    follow_up_on: day(r.follow_up_on)?.slice(0, 10) ?? null,
    opened: r.opened === true,
    watched: r.watched === true,
    label: textOrNull(r.label, 120),
    recommended: textOrNull(r.recommended, 160),
    hiring_soon: r.hiring_soon === "high" || r.hiring_soon === "medium" ? r.hiring_soon : null,
    ikke_fylt: textOrNull(r.ikke_fylt, 120),
    indeed_link: indeedLinkOrNull(r.indeed_link),
  };
}

/** ORDER 235: "Ring i dag" as the ATS sent it, three cards at most; null when absent or not shaped like it. */
export function hiringRingFrom(raw: unknown): HiringRing | null {
  const r = obj(raw);
  if (!r) return null;
  const cards = objs(r.cards)
    .map((c): HiringRingCard | null => {
      const orgnr = str(c.orgnr, 20).replace(/\s/g, "");
      const name = str(c.name, 200).trim();
      if (!ORGNR.test(orgnr) || !name) return null;
      return {
        orgnr,
        name,
        town: textOrNull(c.town, 80),
        county_name: textOrNull(c.county_name, 80),
        trade_names: strings(c.trade_names, 20, 80),
        reason: textOrNull(c.reason, 300),
        ikke_fylt: textOrNull(c.ikke_fylt, 120),
        opener: textOrNull(c.opener, 400),
        status: isHiringStatus(c.status) ? c.status : "new",
        rank: intIn(c.rank, 1, 3) ?? 3,
      };
    })
    .filter((x): x is HiringRingCard => x !== null)
    .slice(0, 3);
  return { title: str(r.title, 60) || "Ring i dag", day: day(r.day)?.slice(0, 10) ?? "", source: str(r.source, 120), cards, daily_alert: r.daily_alert === true };
}

/** A whole number within [min, max], or null for anything else. */
const intIn = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);
/** A town as the settings carry it: plain text of 1 to 60 characters, nothing that could be markup. */
const isTownText = (v: unknown): v is string => typeof v === "string" && v.trim().length >= 1 && v.length <= 60 && !/[<>\u0000-\u001f]/.test(v);
const EMAIL_SHAPE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function countyOptions(v: unknown) {
  return objs(v)
    .filter((c) => typeof c.code === "string" && COUNTY_CODE.test(c.code))
    .map((c) => ({ code: String(c.code), name: str(c.name, 80) || String(c.code) }))
    .slice(0, 30);
}

function areaOptions(v: unknown): HiringAreaOption[] {
  return objs(v)
    .filter((c) => typeof c.key === "string" && TRADE_KEY.test(c.key))
    .map((c) => ({ key: String(c.key), name: str(c.name, 80) || String(c.key), trades: tradeOptions(c.trades) }))
    .slice(0, 40);
}

function tradeOptions(v: unknown) {
  return objs(v)
    .filter((c) => typeof c.key === "string" && TRADE_KEY.test(c.key))
    .map((c) => ({ key: String(c.key), name: str(c.name, 80) || String(c.key) }))
    .slice(0, 60);
}

function firmRefs(v: unknown): HiringFirmRef[] {
  return objs(v)
    .map((f) => ({ orgnr: str(f.orgnr, 20).replace(/\s/g, ""), name: str(f.name, 200).trim(), added_at: isoOrNull(f.added_at) }))
    .filter((f) => ORGNR.test(f.orgnr))
    .map((f) => ({ ...f, name: f.name || orgNumberNo(f.orgnr) }))
    .slice(0, 500);
}

/** The client's settings for the hiring alerts, or null when absent or not shaped like them; never throws. */
export function hiringPrefsFrom(raw: unknown): HiringPrefs | null {
  const r = obj(raw);
  if (!r) return null;
  const rc = obj(r.receive) ?? {};
  const w = obj(r.when) ?? {};
  const f = obj(r.firms) ?? {};
  const o = obj(r.options) ?? {};
  const hoursRaw = Array.isArray(o.hours) ? o.hours : [];
  const h0 = intIn(hoursRaw[0], 0, 23);
  const h1 = intIn(hoursRaw[1], 0, 23);
  const hours: [number, number] = h0 !== null && h1 !== null && h0 <= h1 ? [h0, h1] : [6, 20];
  const hour = intIn(w.hour, hours[0], hours[1]) ?? hours[0];
  const recipients = objs(w.recipients)
    .filter((p) => typeof p.email === "string" && p.email.length <= 254 && EMAIL_SHAPE.test(p.email))
    .map((p) => ({ id: typeof p.id === "string" && TOKEN.test(p.id) ? p.id : null, email: String(p.email), name: textOrNull(p.name, 120), primary: p.primary === true }))
    // The primary address has no id; an extra without one cannot be removed and is not shown.
    .filter((p) => p.primary || p.id !== null)
    .sort((a, b) => Number(b.primary) - Number(a.primary))
    .slice(0, 21);
  const minEmp = intIn(rc.min_employees, 0, 1_000_000);
  const maxEmp = intIn(rc.max_employees, 0, 1_000_000);
  return {
    set_by_client_at: isoOrNull(r.set_by_client_at),
    receive: {
      counties: strings(rc.counties, 30, 10).filter((c) => COUNTY_CODE.test(c)),
      trades: strings(rc.trades, 60, 40).filter((t) => TRADE_KEY.test(t)),
      towns: (Array.isArray(rc.towns) ? rc.towns.filter(isTownText).map((t) => t.trim()) : []).slice(0, 50),
      radius_km: intIn(rc.radius_km, 1, 1000),
      base_known: rc.base_known === true,
      min_employees: minEmp,
      max_employees: maxEmp,
      signal: rc.signal === "adverts" || rc.signal === "won" ? rc.signal : "both",
      only_new: rc.only_new === true,
    },
    when: {
      frequency: w.frequency === "daily" || w.frequency === "monthly" ? w.frequency : "weekly",
      weekday: intIn(w.weekday, 1, 7) ?? 1,
      hour,
      language: w.language === "en" ? "en" : "no",
      paused_until: day(w.paused_until)?.slice(0, 10) ?? null,
      daily_alert: w.daily_alert === true,
      recipients,
    },
    firms: {
      watch: firmRefs(f.watch),
      hidden: firmRefs(f.hidden),
      archive: objs(f.archive)
        .filter((a) => typeof a.id === "string" && TOKEN.test(a.id))
        .map((a) => ({ id: String(a.id), sent_at: isoOrNull(a.sent_at), firm_count: wholeOrZero(a.firm_count), kind: (a.kind === "watch" ? "watch" : "weekly") as HiringLetterRef["kind"], subject: textOrNull(a.subject, 200) }))
        .slice(0, 200),
    },
    options: {
      counties: countyOptions(o.counties),
      trades: tradeOptions(o.trades),
      areas: areaOptions(o.areas),
      towns: [...new Set((Array.isArray(o.towns) ? o.towns.filter(isTownText) : []).map((t) => t.trim()))].slice(0, 1000),
      radius_km: (Array.isArray(o.radius_km) ? o.radius_km : []).filter((n): n is number => intIn(n, 1, 1000) !== null).slice(0, 10),
      hours,
      max_recipients: intIn(o.max_recipients, 0, 20) ?? 5,
      pause_max_days: intIn(o.pause_max_days, 1, 366) ?? 90,
      county_limit: intIn(o.county_limit, 1, 30),
    },
    matches: wholeOrZero(r.matches),
  };
}

/** A stored letter the ATS answers to open_letter, or null when it is not one. */
export function hiringLetterFrom(raw: unknown): HiringLetter | null {
  const r = obj(raw);
  if (!r || typeof r.id !== "string" || !TOKEN.test(r.id) || typeof r.html !== "string") return null;
  return { id: r.id, sent_at: isoOrNull(r.sent_at), subject: textOrNull(r.subject, 200), html: r.html.slice(0, 500_000), firm_count: wholeOrZero(r.firm_count) };
}

/** The firm's own website: a plain http(s) address, nothing else. */
function websiteFrom(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function hiringAgencyRowFrom(r: Record<string, unknown>): HiringAgencyRow | null {
  const orgnr = str(r.orgnr, 20).replace(/\s/g, "");
  const name = str(r.name, 200).trim();
  if (!ORGNR.test(orgnr) || !name) return null;
  return {
    orgnr,
    name,
    town: textOrNull(r.town, 80),
    county_name: textOrNull(r.county_name, 80),
    trade_names: strings(r.trade_names, 20, 80),
    positions: wholeOrZero(r.positions),
    published: isoOrNull(r.published),
    client_not_named: r.client_not_named === true,
  };
}

/** The agency card the ATS answers to hiring_agency_card, or null when it is not one. */
export function hiringAgencyCardFrom(raw: unknown): HiringAgencyCard | null {
  const r = obj(raw);
  const row = r ? hiringAgencyRowFrom(r) : null;
  if (!r || !row) return null;
  const employees = typeof r.employees === "number" && Number.isFinite(r.employees) && r.employees >= 0 ? Math.round(r.employees) : null;
  return { ...row, address: textOrNull(r.address, 300), website: websiteFrom(r.website), industry: textOrNull(r.industry, 200), employees };
}

/** The lead card the ATS answers to hiring_card, or null when it is not one. */
export function hiringCardFrom(raw: unknown): HiringCard | null {
  const r = obj(raw);
  const row = r ? hiringRowFrom(r) : null;
  if (!r || !row) return null;
  const employees = typeof r.employees === "number" && Number.isFinite(r.employees) && r.employees >= 0 ? Math.round(r.employees) : null;
  return { ...row, address: textOrNull(r.address, 300), website: websiteFrom(r.website), industry: textOrNull(r.industry, 200), employees, recruits: textOrNull(r.recruits, 40), firm: firmCardFrom(r.firm_no), contact: hiringContactFrom(r.contact) };
}

/** The general contact inside hiring_card: a phone a tel: link takes, a plain e-mail address, a web address, a street address; nothing else is kept. */
export function hiringContactFrom(raw: unknown): HiringContact | null {
  const c = obj(raw);
  if (!c) return null;
  const phone = textOrNull(c.phone, 40);
  const email = str(c.email, 254).trim();
  return {
    phone: phone && telHref(phone) ? phone : null,
    email: CONFIRM_EMAIL.test(email) && !/[\s"<>,;:]/.test(email) ? email : null,
    website: websiteFrom(c.website),
    address: textOrNull(c.address, 300),
  };
}

/** A link on the firm card: the firm's website, a phone number or an e-mail address, nothing else. */
function firmHrefFrom(v: unknown): string | null {
  const s = str(v, 300).trim();
  if (/^tel:\+?[\d]{6,15}$/.test(s) || /^mailto:[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(s)) return s;
  return websiteFrom(s);
}

/** The firm card the ATS answers inside hiring_card (ORDER 244), or null. */
export function firmCardFrom(raw: unknown): FirmCardNo | null {
  const r = obj(raw);
  if (!r) return null;
  const sections = objs(r.sections)
    .map((x) => ({
      key: str(x.key, 20),
      title: str(x.title, 60),
      source: str(x.source, 120),
      rows: objs(x.rows)
        .map((row) => ({ label: str(row.label, 60), value: str(row.value, 400), tone: row.tone === "danger" ? ("danger" as const) : null, href: firmHrefFrom(row.href) }))
        .filter((row) => row.label && row.value)
        .slice(0, 20),
      bars: objs(x.bars)
        .map((b) => ({ month: str(b.month, 12), adverts: wholeOrZero(b.adverts) }))
        .slice(0, 24),
    }))
    .filter((x) => x.title && x.rows.length)
    .slice(0, 8);
  return sections.length ? { sections, footer: str(r.footer, 200) } : null;
}

function hiringProjectsFrom(raw: unknown): HiringProjects | null {
  const r = obj(raw);
  if (!r) return null;
  const req = obj(r.request);
  const sentAt = req ? isoOrNull(req.sent_at) : null;
  return {
    count: wholeOrZero(r.count),
    won_count: wholeOrZero(r.won_count),
    counties: strings(r.counties, 20, 80),
    rows: objs(r.rows)
      .filter((p) => typeof p.id === "string" && p.id.length > 0)
      .map((p) => ({ id: String(p.id).slice(0, 60), title: str(p.title, 300), county: textOrNull(p.county, 80), stage: str(p.stage, 40) }))
      .slice(0, 200),
    request: sentAt ? { sent_at: sentAt, status: str(req?.status, 40) } : null,
    terms: termsTextFrom(obj(r.terms)),
    terms_accepted: r.terms_accepted === true,
    email: str(r.email, 254),
  };
}

/** The hiring part of the ATS's answer, or null: absent, or not shaped like one. */
export function hiringFrom(raw: unknown): Hiring | null {
  const r = obj(raw);
  const s = obj(r?.subscription);
  const t = obj(r?.terms);
  if (!r || !s || !t) return null;
  const f = obj(r.filters);
  return {
    subscription: {
      status: str(s.status, 40),
      counties: strings(s.counties, 20, 80),
      trades: strings(s.trades, 30, 80),
      free_until: day(s.free_until)?.slice(0, 10) ?? null,
      tier: s.tier === "basis" ? "basis" : "premium",
      frequency: str(s.frequency, 40),
    },
    terms: { ...termsTextFrom(t), accepted: t.accepted === true, ready: t.ready === true },
    rows: objs(r.rows)
      .map(hiringRowFrom)
      .filter((x): x is HiringRow => x !== null)
      .slice(0, 1000),
    agency_rows: objs(r.agency_rows)
      .map(hiringAgencyRowFrom)
      .filter((x): x is HiringAgencyRow => x !== null)
      .slice(0, 1000),
    last_viewed_at: isoOrNull(r.last_viewed_at),
    filters: { counties: countyOptions(f?.counties), trades: tradeOptions(f?.trades) },
    projects: hiringProjectsFrom(r.projects),
    prefs: hiringPrefsFrom(r.prefs),
    confirm: t.accepted === true ? null : hiringConfirmFrom(r.confirm),
    beta_notice: textOrNull(r.beta_notice, 600),
    plans: hiringPlansFrom(r.plans),
    ring: hiringRingFrom(r.ring),
  };
}

/** "Trøndelag · Tømrer, Murer · prøveperiode til 31. desember 2026": the line under the section's name. */
export function hiringSubtitle(h: Hiring): string {
  const s = h.subscription;
  const trial = s.free_until && s.tier !== "basis" ? `prøveperiode til ${dayNo(s.free_until)}` : null;
  return [s.counties.join(", "), s.trades.join(", "), trial].filter(Boolean).join(" · ");
}

// ---------------------------------------------------------------------------
// ORDER 252: the firms list as a page the ATS cuts and sorts (search, filters,
// pages). The list is fetched from /api/min-side/<token>/hiring, which passes
// only these shapes on; Basis is limited by the ATS itself.
// ---------------------------------------------------------------------------

export type TableNeed = { urgent: boolean; adverts30: number; openDays: number | null; positions: number };
export type ClientTableRow = {
  rank: number;
  orgnr: string;
  name: string;
  town: string | null;
  county_name: string | null;
  /** Trade names, Norwegian. */
  trades: string[];
  label: string | null;
  /** Null on Basis. */
  need: TableNeed | null;
  found_at: string | null;
  /** Null on Basis. */
  english_ok: boolean | null;
  recommended: { reason: string } | null;
  status: HiringStatus;
  note: string | null;
  follow_up_on: string | null;
  watched: boolean;
};
export const TABLE_LOCKS = ["tile_urgent", "tile_english", "tile_recommended", "filter_occupation", "filter_new", "filter_english", "download", "column_need", "contact"] as const;
export type TableLock = (typeof TABLE_LOCKS)[number];
export type ClientTable = {
  tier: HiringTier;
  rows: ClientTableRow[];
  total: number;
  all: number;
  page: number;
  size: number;
  pages: number;
  tiles: { newThisWeek: number; urgent: number | null; englishOk: number | null; recommended: number | null };
  /** Empty on Premium. */
  locks: TableLock[];
  filters: { counties: { code: string; name: string }[]; occupations: { key: string; name: string }[] };
  /** ORDER 243: "Listen oppdateres" while ArbeidMatch reviews the new firms and none is on the list yet; else null. */
  updating: string | null;
};

export const TABLE_SORTS = ["default", "newest", "name"] as const;
export type TableSort = (typeof TABLE_SORTS)[number];
export const TABLE_SIZES = [10, 20, 50] as const;
export type TableSize = (typeof TABLE_SIZES)[number];

/** What the client has chosen on the list. */
export type HiringQuery = {
  q: string;
  county: string;
  occupation: string;
  onlyNew: boolean;
  english: boolean;
  status: HiringStatus | "";
  sort: TableSort;
  page: number;
  size: TableSize;
};
export const NO_HIRING_QUERY: HiringQuery = { q: "", county: "", occupation: "", onlyNew: false, english: false, status: "", sort: "default", page: 1, size: 20 };

/** Free text as the search carries it: up to 100 characters, nothing that could be markup or a control character. */
const SEARCH_TEXT = /^[^<>\u0000-\u001f]{1,100}$/;
const nonNegInt = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

/** The filters of a query as URL parameters, without page and size (the CSV takes these). */
function filterParams(f: HiringQuery): URLSearchParams {
  const q = new URLSearchParams();
  const text = f.q.trim();
  if (text && SEARCH_TEXT.test(text)) q.set("q", text);
  if (COUNTY_CODE.test(f.county)) q.set("county", f.county);
  if (TRADE_KEY.test(f.occupation)) q.set("occupation", f.occupation);
  if (f.onlyNew) q.set("new", "1");
  if (f.english) q.set("english", "1");
  if (isHiringStatus(f.status)) q.set("status", f.status);
  if (f.sort !== "default" && (TABLE_SORTS as readonly string[]).includes(f.sort)) q.set("sort", f.sort);
  return q;
}

/** The list's own address on this site for the choice on screen. */
export function hiringTableHref(token: string, f: HiringQuery): string {
  const q = filterParams(f);
  if (Number.isInteger(f.page) && f.page > 1) q.set("page", String(Math.min(f.page, 9999)));
  if (f.size !== 20) q.set("size", String(f.size));
  const s = q.toString();
  return `/api/min-side/${encodeURIComponent(token)}/hiring${s ? `?${s}` : ""}`;
}

/** The CSV download with the filters on screen; the ATS refuses it on Basis. */
export function hiringCsvHref(token: string, f: HiringQuery): string {
  const s = filterParams(f).toString();
  return `/api/min-side/${encodeURIComponent(token)}/hiring-csv${s ? `?${s}` : ""}`;
}

/** One known filter parameter in its shape, or false; the list and the CSV share these. */
function filterParamOk(k: string, v: string): boolean {
  if (k === "county") return COUNTY_CODE.test(v);
  if (k === "occupation" || k === "trade") return TRADE_KEY.test(v);
  if (k === "english" || k === "new") return v === "1";
  if (k === "status") return isHiringStatus(v);
  if (k === "sort") return (TABLE_SORTS as readonly string[]).includes(v);
  if (k === "q") return SEARCH_TEXT.test(v);
  return false;
}

/** The list query as the proxy passes it on: only the known values in their shapes, each once, or null for anything else. */
export function hiringTableQuery(params: URLSearchParams): string | null {
  const out = new URLSearchParams();
  for (const [k, v] of params) {
    if (out.has(k)) return null;
    if (k === "page" && /^[1-9][0-9]{0,3}$/.test(v)) out.set(k, v);
    else if (k === "size" && (v === "10" || v === "20" || v === "50")) out.set(k, v);
    else if (k !== "trade" && filterParamOk(k, v)) out.set(k, v);
    else return null;
  }
  return out.toString();
}

/** The CSV query as the proxy passes it on: the list's filters (and the older `trade`), or null for anything else. */
export function hiringCsvQuery(params: URLSearchParams): string | null {
  const out = new URLSearchParams();
  for (const [k, v] of params) {
    if (out.has(k) || !filterParamOk(k, v)) return null;
    out.set(k, v);
  }
  return out.toString();
}

function tableNeedFrom(raw: unknown): TableNeed | null {
  const n = obj(raw);
  if (!n) return null;
  return { urgent: n.urgent === true, adverts30: nonNegInt(n.adverts30) ?? 0, openDays: nonNegInt(n.openDays), positions: nonNegInt(n.positions) ?? 0 };
}

function tableRowFrom(r: Record<string, unknown>, i: number): ClientTableRow | null {
  const orgnr = str(r.orgnr, 20).replace(/\s/g, "");
  const name = str(r.name, 200).trim();
  if (!ORGNR.test(orgnr) || !name) return null;
  const rec = obj(r.recommended);
  const reason = rec ? textOrNull(rec.reason, 160) : null;
  return {
    rank: nonNegInt(r.rank) ?? i + 1,
    orgnr,
    name,
    town: textOrNull(r.town, 80),
    county_name: textOrNull(r.county_name, 80),
    trades: strings(r.trades, 20, 80),
    label: textOrNull(r.label, 120),
    need: tableNeedFrom(r.need),
    found_at: isoOrNull(r.found_at),
    english_ok: typeof r.english_ok === "boolean" ? r.english_ok : null,
    recommended: reason ? { reason } : null,
    status: isHiringStatus(r.status) ? r.status : "new",
    note: textOrNull(r.note, 2000),
    follow_up_on: day(r.follow_up_on)?.slice(0, 10) ?? null,
    watched: r.watched === true,
  };
}

/** The list page the ATS answers, or null when it is not shaped like one; recommended firms first, the rest as sent. */
export function clientTableFrom(raw: unknown): ClientTable | null {
  const r = obj(raw);
  if (!r || !Array.isArray(r.rows)) return null;
  const rows = objs(r.rows)
    .map(tableRowFrom)
    .filter((x): x is ClientTableRow => x !== null)
    .slice(0, 50);
  const t = obj(r.tiles) ?? {};
  const f = obj(r.filters) ?? {};
  return {
    tier: r.tier === "basis" ? "basis" : "premium",
    rows: [...rows.filter((x) => x.recommended), ...rows.filter((x) => !x.recommended)],
    total: nonNegInt(r.total) ?? rows.length,
    all: nonNegInt(r.all) ?? rows.length,
    page: intIn(r.page, 1, 100000) ?? 1,
    size: intIn(r.size, 1, 50) ?? 20,
    pages: intIn(r.pages, 0, 100000) ?? 1,
    tiles: { newThisWeek: nonNegInt(t.newThisWeek) ?? 0, urgent: nonNegInt(t.urgent), englishOk: nonNegInt(t.englishOk), recommended: nonNegInt(t.recommended) },
    locks: [...new Set(strings(r.locks, 20, 30).filter((x): x is TableLock => (TABLE_LOCKS as readonly string[]).includes(x)))],
    filters: { counties: countyOptions(f.counties), occupations: tradeOptions(f.occupations) },
    updating: typeof r.updating === "string" && r.updating.trim() && r.updating.length <= 80 ? r.updating.trim() : null,
  };
}

/** The locks before the first page arrives: those the ATS sends on Basis, none on Premium. */
export function defaultLocks(tier: HiringTier): TableLock[] {
  return tier === "basis" ? [...TABLE_LOCKS] : [];
}

/** ORDER 252: "Behov" of a row in words beside the Haster chip: the adverts of 30 days, else how long it has been open. */
export function needWords(n: TableNeed): string {
  if (n.urgent || n.openDays === null) {
    if (!n.adverts30) return "";
    return n.adverts30 === 1 ? "1 utlysning på 30 dager" : `${n.adverts30} utlysninger på 30 dager`;
  }
  return n.openDays === 1 ? "Åpen i 1 dag" : `Åpen i ${n.openDays} dager`;
}

/** The status a click on the chip moves to: Ny, Ringt, Møte avtalt, Ny kunde, Ikke aktuell, and round; Kontaktet goes on to Ringt. */
export function nextHiringStatus(s: HiringStatus): HiringStatus {
  const order: HiringStatus[] = ["new", "called", "meeting", "won", "not_relevant"];
  if (s === "contacted") return "called";
  return order[(order.indexOf(s) + 1) % order.length];
}

/** What "Åpne lead" does: the card in Premium, the "Bedriftskortet er Premium" dialog in Basis. */
export function leadAction(tier: HiringTier): "card" | "premium" {
  return tier === "premium" ? "card" : "premium";
}

export const HIRING_STATUS_NO: Record<HiringStatus, string> = { new: "Ny", contacted: "Kontaktet", called: "Ringt", meeting: "Møte avtalt", won: "Ny kunde", not_relevant: "Ikke aktuell" };

/** The lead card as plain text, for "Kopier". */
export function leadCardText(c: HiringCard, note: string, followUp: string): string {
  const lines: [string, string | null][] = [
    ["Org.nr", orgNumberNo(c.orgnr)],
    ["Bransje", c.industry],
    ["Ansatte", c.employees === null ? null : String(c.employees)],
    ["Adresse", c.address ?? ([c.town, c.county_name].filter(Boolean).join(", ") || null)],
    ["Nettsted", c.website],
    ["Fag", c.trade_names.join(", ") || null],
    ["Behov", c.behov],
    ["Byrå", c.recruits],
    ["Språk", c.english_ok ? "Aksepterer engelsk" : "Ikke oppgitt"],
    ["Offentlig kontrakt", c.won],
    ["Status", HIRING_STATUS_NO[c.status]],
    ["Følg opp", followUp ? dayNo(followUp) : null],
    ["Notat", note.trim() || null],
  ];
  return [c.name, ...lines.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)].join("\n");
}

/** The stage of a project in the teaser, in Norwegian; an unknown stage is shown as sent. */
export function projectStageNo(stage: string): string {
  const words: Record<string, string> = { planned: "Planlagt", tender: "Åpen konkurranse", closed: "Venter på tildeling", awarded: "Tildelt", cancelled: "Avlyst" };
  return words[stage] ?? stage;
}

/** "Prøv prosjektvarsler" from the weekly letter (?hiring=projects) opens the hiring section at the projects card; ?hiring=agency (ORDER 220) opens the tab "Via bemanningsbyrå". */
export function hiringIntentFromSearch(search: string): "projects" | "agency" | null {
  const v = new URLSearchParams(search).get("hiring");
  return v === "projects" || v === "agency" ? v : null;
}

/** ORDER 244: ?firm=<orgnr> opens that firm's card in Firms hiring; anything but nine digits is no firm. */
export function firmFromSearch(search: string): string | null {
  const v = new URLSearchParams(search).get("firm");
  return v && /^\d{9}$/.test(v) ? v : null;
}

/** The address with ?firm= set to the open card, or taken off when it closes; the rest of the query and the hash stay. */
export function withFirmParam(href: string, orgnr: string | null): string {
  const u = new URL(href);
  if (orgnr) u.searchParams.set("firm", orgnr);
  else u.searchParams.delete("firm");
  return `${u.pathname}${u.search}${u.hash}`;
}

/** The project teaser replaces the empty Prosjektvarsler state only for a person with neither alerts nor free months. */
export function showsProjectsTeaser(p: Pick<Profile, "alerts" | "free_alerts" | "hiring">): boolean {
  return !p.alerts && !p.free_alerts && Boolean(p.hiring?.projects);
}

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

export const HIRING_ACTIONS = [
  "hiring_terms",
  "hiring_viewed",
  "hiring_card",
  "hiring_agency_card",
  "hiring_lead",
  "hiring_feedback",
  "hiring_stop",
  "hiring_premium",
  "projects_trial",
  "close_account",
  "hiring_prefs_receive",
  "hiring_prefs_when",
  "hiring_prefs_firms",
  "hiring_confirm",
  "hiring_beta_ack",
  "hiring_confirm_count",
  // ORDER 235: "Daglig varsel", on or off.
  "hiring_daily_alert",
] as const;

export function isHiringAction(v: unknown): v is (typeof HIRING_ACTIONS)[number] {
  return typeof v === "string" && (HIRING_ACTIONS as readonly string[]).includes(v);
}

/** ORDER 170: the settings actions, saved on every change, which have a rate-limit bucket of their own. */
export function isHiringPrefsAction(v: unknown): v is "hiring_prefs_receive" | "hiring_prefs_when" | "hiring_prefs_firms" {
  return v === "hiring_prefs_receive" || v === "hiring_prefs_when" || v === "hiring_prefs_firms";
}

/** A list of at most 20 values that each pass the check, or undefined when it is not one. */
function boundedList(v: unknown, ok: (x: unknown) => boolean): string[] | undefined {
  return Array.isArray(v) && v.length <= 20 && v.every(ok) ? (v as string[]) : undefined;
}

/** A whole number within the range, or null; undefined when it is neither. */
function intOrNull(v: unknown, min: number, max: number): number | null | undefined {
  if (v === null) return null;
  return intIn(v, min, max) ?? undefined;
}

function prefsReceiveRequest(raw: Record<string, unknown>): Record<string, unknown> | null {
  const body: Record<string, unknown> = { action: "hiring_prefs_receive" };
  if (raw.counties !== undefined) {
    const v = boundedList(raw.counties, (x) => typeof x === "string" && COUNTY_CODE.test(x));
    if (!v) return null;
    body.counties = v;
  }
  if (raw.trades !== undefined) {
    const v = boundedList(raw.trades, (x) => typeof x === "string" && TRADE_KEY.test(x));
    if (!v) return null;
    body.trades = v;
  }
  if (raw.towns !== undefined) {
    const v = boundedList(raw.towns, isTownText);
    if (!v) return null;
    body.towns = v.map((t) => t.trim());
  }
  for (const [key, max] of [
    ["radius_km", 1000],
    ["min_employees", 1_000_000],
    ["max_employees", 1_000_000],
  ] as const) {
    if (raw[key] === undefined) continue;
    const v = intOrNull(raw[key], key === "radius_km" ? 1 : 0, max);
    if (v === undefined) return null;
    body[key] = v;
  }
  if (raw.signal !== undefined) {
    if (raw.signal !== "adverts" && raw.signal !== "won" && raw.signal !== "both") return null;
    body.signal = raw.signal;
  }
  if (raw.only_new !== undefined) {
    if (typeof raw.only_new !== "boolean") return null;
    body.only_new = raw.only_new;
  }
  return Object.keys(body).length > 1 ? body : null;
}

function prefsWhenRequest(raw: Record<string, unknown>): Record<string, unknown> | null {
  const action = "hiring_prefs_when";
  const fields = ["frequency", "weekday", "hour", "language", "paused_until"].filter((k) => raw[k] !== undefined);
  // Adding or removing a recipient is a request of its own, never mixed with the other fields.
  if (raw.add_recipient !== undefined) {
    const a = obj(raw.add_recipient);
    if (!a || fields.length || raw.remove_recipient !== undefined) return null;
    if (typeof a.email !== "string" || a.email.length > 254 || !EMAIL_SHAPE.test(a.email.trim())) return null;
    const add: Record<string, string> = { email: a.email.trim() };
    if (a.name !== undefined) {
      if (typeof a.name !== "string" || a.name.length > 120) return null;
      if (a.name.trim()) add.name = a.name.trim();
    }
    return { action, add_recipient: add };
  }
  if (raw.remove_recipient !== undefined) {
    if (fields.length || typeof raw.remove_recipient !== "string" || !TOKEN.test(raw.remove_recipient)) return null;
    return { action, remove_recipient: raw.remove_recipient };
  }
  const body: Record<string, unknown> = { action };
  if (raw.frequency !== undefined) {
    if (raw.frequency !== "daily" && raw.frequency !== "weekly" && raw.frequency !== "monthly") return null;
    body.frequency = raw.frequency;
  }
  if (raw.weekday !== undefined) {
    if (intIn(raw.weekday, 1, 7) === null) return null;
    body.weekday = raw.weekday;
  }
  if (raw.hour !== undefined) {
    if (intIn(raw.hour, 6, 20) === null) return null;
    body.hour = raw.hour;
  }
  if (raw.language !== undefined) {
    if (raw.language !== "no" && raw.language !== "en") return null;
    body.language = raw.language;
  }
  if (raw.paused_until !== undefined) {
    if (typeof raw.paused_until !== "string" || (raw.paused_until !== "" && !DAY_SHAPE.test(raw.paused_until))) return null;
    body.paused_until = raw.paused_until;
  }
  return Object.keys(body).length > 1 ? body : null;
}

function prefsFirmsRequest(raw: Record<string, unknown>): Record<string, unknown> | null {
  const action = "hiring_prefs_firms";
  const keys = (["watch", "unwatch", "hide", "unhide", "open_letter"] as const).filter((k) => raw[k] !== undefined);
  if (keys.length !== 1) return null;
  const key = keys[0];
  const value = raw[key];
  if (typeof value !== "string") return null;
  if (key === "open_letter" ? !TOKEN.test(value) : !ORGNR.test(value)) return null;
  return { action, [key]: value };
}

const boundedText = (v: unknown, max: number): string | null => (typeof v === "string" && v.length <= max ? v : null);
const isCountyCode = (x: unknown) => typeof x === "string" && COUNTY_CODE.test(x);
const isTradeKey = (x: unknown) => typeof x === "string" && TRADE_KEY.test(x);

/**
 * ORDER 171 and 181: the billing of a paid plan (ORDER 171's fields), each a
 * bounded plain value, or null when it is not shaped like one. The postnummer
 * and the e-mail are the ATS's to refuse, so its message lands at its field.
 */
function billingRequest(raw: unknown): Record<string, unknown> | null {
  const b = obj(raw);
  if (!b) return null;
  const billing = {
    delivery: b.delivery,
    invoice_email: boundedText(b.invoice_email ?? "", 254),
    billing_same_as_address: b.billing_same_as_address,
    billing_address: boundedText(b.billing_address ?? "", 200),
    billing_postal_code: boundedText(b.billing_postal_code ?? "", 12),
    billing_city: boundedText(b.billing_city ?? "", 80),
  };
  if (typeof billing.billing_same_as_address !== "boolean") return null;
  if ([billing.billing_address, billing.billing_postal_code, billing.billing_city, billing.invoice_email].some((v) => v === null)) return null;
  if (billing.delivery !== "email" && billing.delivery !== "ehf") return null;
  return billing;
}

/** ORDER 181: "Premium", with the billing of "Fakturering" when the firm has none on file. */
function premiumRequest(raw: Record<string, unknown>): Record<string, unknown> | null {
  if (raw.billing === undefined) return { action: "hiring_premium" };
  const billing = billingRequest(raw.billing);
  return billing ? { action: "hiring_premium", billing } : null;
}

/** ORDER 181: the live count on "Bekreft og start", the counties and trades on screen; none is a valid choice. */
function confirmCountRequest(raw: Record<string, unknown>): Record<string, unknown> | null {
  const counties = boundedList(raw.counties ?? [], isCountyCode);
  const trades = boundedList(raw.trades ?? [], isTradeKey);
  return counties && trades ? { action: "hiring_confirm_count", counties, trades } : null;
}

/**
 * ORDER 171 and 181: "Godta og start", the person, what he receives and the
 * two boxes, each field a bounded plain value; no billing any more. The shapes
 * (the e-mail, at least one trade and county, the ticks) are the ATS's to
 * refuse, so its message lands under the right field.
 */
function confirmRequest(raw: Record<string, unknown>): Record<string, unknown> | null {
  const p = obj(raw.person);
  const rc = obj(raw.receive);
  if (!p || !rc) return null;
  const person = { full_name: boundedText(p.full_name, 120), role: boundedText(p.role ?? "", 80), email: boundedText(p.email, 254) };
  if (Object.values(person).some((v) => v === null)) return null;
  const counties = boundedList(rc.counties, isCountyCode);
  const trades = boundedList(rc.trades, isTradeKey);
  if (!counties || !trades) return null;
  if (rc.frequency !== "daily" && rc.frequency !== "weekly" && rc.frequency !== "monthly") return null;
  if (typeof rc.only_new !== "boolean") return null;
  if (typeof raw.accept_terms !== "boolean" || typeof raw.accept_beta !== "boolean") return null;
  const receive = { trades, counties, frequency: rc.frequency, only_new: rc.only_new };
  return { action: "hiring_confirm", person, receive, accept_terms: raw.accept_terms, accept_beta: raw.accept_beta };
}

/**
 * The body the proxy passes on for one of the hiring actions, with only the
 * fields named and as plain bounded values, or null when it is not one. The
 * ATS validates again.
 */
export function hiringRequest(raw: Record<string, unknown>): Record<string, unknown> | null {
  const action = raw.action;
  switch (action) {
    case "hiring_viewed":
    case "hiring_stop":
    case "projects_trial":
    case "close_account":
      return { action };
    case "hiring_terms":
      return raw.service === "hiring" || raw.service === "projects" ? { action, service: raw.service } : null;
    case "hiring_card":
    case "hiring_agency_card":
      return typeof raw.orgnr === "string" && ORGNR.test(raw.orgnr) ? { action, orgnr: raw.orgnr } : null;
    case "hiring_lead": {
      if (typeof raw.orgnr !== "string" || !ORGNR.test(raw.orgnr)) return null;
      const body: Record<string, unknown> = { action, orgnr: raw.orgnr };
      if (raw.status !== undefined) {
        if (!isHiringStatus(raw.status)) return null;
        body.status = raw.status;
      }
      // ORDER 235: a mark set on a Ring i dag card says so.
      if (raw.from !== undefined) {
        if (raw.from !== "ring") return null;
        body.from = "ring";
      }
      if (raw.note !== undefined) {
        if (typeof raw.note !== "string" || raw.note.length > 2000) return null;
        body.note = raw.note;
      }
      if (raw.follow_up_on !== undefined) {
        if (typeof raw.follow_up_on !== "string" || (raw.follow_up_on !== "" && !DAY_SHAPE.test(raw.follow_up_on))) return null;
        body.follow_up_on = raw.follow_up_on;
      }
      return Object.keys(body).length > 2 ? body : null;
    }
    case "hiring_feedback": {
      const body: Record<string, unknown> = { action };
      if (raw.score !== undefined) {
        if (typeof raw.score !== "number" || !Number.isInteger(raw.score) || raw.score < 1 || raw.score > 5) return null;
        body.score = raw.score;
      }
      if (raw.text !== undefined) {
        if (typeof raw.text !== "string" || raw.text.length > 2000) return null;
        body.text = raw.text;
      }
      return Object.keys(body).length > 1 ? body : null;
    }
    case "hiring_prefs_receive":
      return prefsReceiveRequest(raw);
    case "hiring_prefs_when":
      return prefsWhenRequest(raw);
    case "hiring_prefs_firms":
      return prefsFirmsRequest(raw);
    case "hiring_beta_ack":
      return { action };
    case "hiring_daily_alert":
      return typeof raw.on === "boolean" ? { action, on: raw.on } : null;
    case "hiring_confirm":
      return confirmRequest(raw);
    case "hiring_confirm_count":
      return confirmCountRequest(raw);
    case "hiring_premium":
      return premiumRequest(raw);
    default:
      return null;
  }
}
