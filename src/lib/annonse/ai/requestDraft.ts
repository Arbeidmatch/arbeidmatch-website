import "server-only";

import {
  COUNTIES,
  ELSEWHERE_IN_COUNTY,
  PICK_DATE,
  ROLES_BY_TRADE,
  TRADES,
  WHEN_OPTIONS,
  countyOf,
} from "@/components/rask-foresporsel/data";
import type { RequestDraft } from "@/components/site/sheet/requestDraft";
import { jobbos } from "@/lib/annonse/firmAccount";
import { BENEFITS, NO_BENEFITS, formatKroner, parseKroner, toggleBenefit, type Benefit, type TradeKey } from "@/lib/pay-conditions";

import type { Caller } from "./oauth";

/**
 * A draft of "Be om kandidater" written by the firm's assistant (ORDER 1334).
 * It is only kept, for this firm and 30 days: nothing reaches RecOS before a
 * person at the firm has opened it in the form, read it and sent it. Every
 * choice is one of the form's own; contact details are refused, as the person
 * fills in their own.
 */

type Json = Record<string, unknown>;

export const REQUEST_SCHEMA: Json = {
  type: "object",
  properties: {
    trade: { type: "string", enum: TRADES.map((t) => t.label) },
    roles: {
      type: "array",
      description: `Who is needed and how many. Roles of the form: ${TRADES.filter((t) => ROLES_BY_TRADE[t.key].length).map((t) => `${t.label}: ${ROLES_BY_TRADE[t.key].join(", ")}`).join(". ")}. At most one role outside its trade's list.`,
      items: { type: "object", properties: { role: { type: "string" }, count: { type: "integer", minimum: 1, maximum: 50 } }, required: ["role", "count"] },
    },
    start: { type: "string", description: `${WHEN_OPTIONS.map((w) => `"${w}"`).join(", ")}, or a date as yyyy-mm-dd.` },
    county: { type: "string", enum: COUNTIES.map((c) => c.name) },
    town: { type: "string", description: `A town of the county (${COUNTIES.map((c) => `${c.name}: ${c.towns.join(", ")}`).join("; ")}), or "${ELSEWHERE_IN_COUNTY}".` },
    payFrom: { type: "number", description: "NOK per hour, gross." },
    payTo: { type: "number", description: "NOK per hour, gross." },
    benefits: { type: "array", items: { type: "string", enum: [...BENEFITS] } },
    language: { type: "string", description: "The language needed at work, e.g. Norsk or Engelsk." },
    description: { type: "string", description: "A short description of the work, at most 500 characters. No names, e-mail addresses or phone numbers." },
  },
  required: ["trade", "roles"],
};

/** An e-mail address, or a phone number as people write one in the Nordic countries or with a country code. */
const CONTACT = [
  /@/,
  /(?:\+|\b00)\d[\d\s().-]{6,}\d/,
  /(?<!\d)[2-9](?:[ .-]?\d){7}(?!\d)/,
  /(?<!\d)4[5-7](?:[ .-]?\d){8,9}(?!\d)/,
  /(?<!\d)0(?:[ -]?\d){8,9}(?!\d)/,
];
/** A date is eight digits too, and is no phone number. */
const DATES = /\b20\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\.\d{1,2}\.20\d{2}\b/g;
export const hasContact = (text: string) => CONTACT.some((re) => re.test(text.replace(DATES, "x")));

const text = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const same = (a: string, b: string) => a.toLocaleLowerCase("nb") === b.toLocaleLowerCase("nb");

/** The assistant's words as the form's own answers; throws, with the choices, on anything the form does not have. */
export function readRequest(args: Json, today: string): RequestDraft {
  const words = [args.trade, args.start, args.county, args.town, args.language, args.description, ...(Array.isArray(args.roles) ? args.roles.map((r) => (r as Json | null)?.role) : [])];
  if (words.some((w) => typeof w === "string" && hasContact(w))) {
    throw new Error("No e-mail addresses or phone numbers in the request: the person at the firm fills in their own contact details in the form.");
  }
  const trade = TRADES.find((t) => same(t.label, text(args.trade, 60)) || t.key === args.trade);
  if (!trade) throw new Error(`trade must be one of: ${TRADES.map((t) => t.label).join(", ")}`);

  const listed = ROLES_BY_TRADE[trade.key as TradeKey];
  const roles: string[] = [];
  const roleCounts: Record<string, number> = {};
  let otherRole = "";
  for (const raw of Array.isArray(args.roles) ? args.roles : []) {
    const r = (raw ?? {}) as Json;
    const name = text(r.role, 80);
    const count = Number(r.count);
    if (name.length < 2) throw new Error("every role needs a name");
    if (!Number.isInteger(count) || count < 1 || count > 50) throw new Error(`the number of people for ${name} must be 1 to 50`);
    const known = listed.find((x) => same(x, name));
    if (known ? roles.includes(known) : same(otherRole, name)) throw new Error(`${name} is listed twice`);
    if (known) roles.push(known);
    else if (!otherRole) otherRole = name;
    else throw new Error(`only one role outside the list of ${trade.label}${listed.length ? ` (${listed.join(", ")})` : ""}`);
    roleCounts[known ?? name] = count;
  }

  let when = "";
  let date = "";
  const start = text(args.start, 40);
  if (start) {
    const option = WHEN_OPTIONS.find((w) => same(w, start));
    if (option) when = option;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(start) && new Date(`${start}T00:00:00Z`).toJSON()?.slice(0, 10) === start && start >= today) {
      when = PICK_DATE;
      date = start;
    } else throw new Error(`start must be ${WHEN_OPTIONS.map((w) => `"${w}"`).join(", ")} or a date from today as yyyy-mm-dd`);
  }

  const countyName = text(args.county, 60);
  const county = countyName ? countyOf(COUNTIES.find((c) => same(c.name, countyName))?.name ?? "") : null;
  if (countyName && !county) throw new Error(`county must be one of: ${COUNTIES.map((c) => c.name).join(", ")}`);
  const townName = text(args.town, 60);
  let town = "";
  if (townName) {
    if (!county) throw new Error("give the county of the town");
    const towns = [...county.towns, ELSEWHERE_IN_COUNTY];
    town = towns.find((t) => same(t, townName)) ?? "";
    if (!town) throw new Error(`town must be one of: ${towns.join(", ")}`);
  }

  const kroner = (v: unknown, key: string) => {
    if (v === undefined || v === null || v === "") return null;
    const n = parseKroner(v);
    if (n === null || n <= 0 || n > 2000) throw new Error(`${key} must be NOK per hour`);
    return n;
  };
  const from = kroner(args.payFrom, "payFrom");
  const to = kroner(args.payTo, "payTo");
  if (to !== null && from === null) throw new Error("give payFrom together with payTo");
  if (from !== null && to !== null && to < from) throw new Error("payTo cannot be lower than payFrom");

  let benefits: Benefit[] = [];
  const wanted = Array.isArray(args.benefits) ? args.benefits.map((b) => text(b, 60)) : [];
  for (const w of new Set(wanted)) {
    const b = BENEFITS.find((x) => same(x, w));
    if (!b) throw new Error(`benefits must be from: ${BENEFITS.join(", ")}`);
    const next = toggleBenefit(benefits, b);
    // The form lets "Ingen tillegg" stand alone, and one housing answer only.
    if (next.length !== benefits.length + 1) throw new Error(`these benefits exclude each other: ${wanted.join(", ")} ("${NO_BENEFITS}" stands alone; one housing answer)`);
    benefits = next;
  }

  return {
    trade: trade.key,
    roles,
    otherRole,
    roleCounts,
    when,
    date,
    county: county?.name ?? "",
    town,
    payFrom: from === null ? "" : formatKroner(from),
    payTo: to === null ? "" : formatKroner(to),
    benefits,
    language: text(args.language, 80),
    description: text(args.description, 500),
  };
}

/** What the form still asks for, beside the person's own details. */
export function missingInRequest(d: RequestDraft): string[] {
  return [
    !d.roles.length && !d.otherRole && "roles",
    !d.when && "start",
    !d.county && "county",
    !d.town && "town",
  ].filter((x): x is string => Boolean(x));
}

export async function saveRequestDraft(args: Json, caller: Caller, origin: string) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
  const content = readRequest(args, today);
  const db = jobbos();
  if (!db) throw new Error("unavailable");
  const { data, error } = await db
    .from("ai_request_drafts")
    .insert({ firm_id: caller.firmId, account_id: caller.accountId, content })
    .select("public_id,expires_at")
    .single();
  const row = data as { public_id: string; expires_at: string } | null;
  if (error || !row) throw new Error("the draft could not be saved");
  return {
    saved: true,
    sent: false,
    number: row.public_id,
    open: `${origin}/?foresporsel=${row.public_id}`,
    expires: row.expires_at.slice(0, 10),
    missing: missingInRequest(content),
    personFillsIn: ["their name", "their work e-mail", "the confirmation of pay and conditions", "the privacy notice and the terms"],
    nextStep: "A person at the firm opens the link, signs in, reads the request, fills in their own details and sends it. Nothing has been sent to ArbeidMatch.",
  };
}
