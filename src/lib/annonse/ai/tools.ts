import "server-only";

import { randomBytes } from "node:crypto";

import { addressLine, jobbos, sha256 } from "@/lib/annonse/firmAccount";
import { normalizeOrgNumber } from "@/lib/orgNumber";

import { FIELDS, cleanAnswers, findOccupation, findPlace, missingFields } from "./form";
import type { Caller } from "./oauth";
import { checkText, rulesFor, type Country } from "./rules";

/**
 * The eight things ArbeidMatch does for the firm's assistant (the approved
 * page, "Hva ArbeidMatch gjør for assistenten deres"), as MCP tools. Each one
 * reads only what the connected firm may see; the last saves a draft and never
 * publishes or sends it.
 */

type Json = Record<string, unknown>;
export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  annotations: Json;
  run: (args: Json, caller: Caller, origin: string) => Promise<unknown>;
};

const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const country = (v: unknown): Country => (v === "se" || v === "dk" ? v : "no");
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

const DRAFT = /^AM-\d{6}$/;

async function firmFacts(caller: Caller) {
  const db = jobbos();
  if (!db) throw new Error("unavailable");
  const { data: firm } = await db.from("firms").select("name,org_number,address").eq("id", caller.firmId).maybeSingle();
  const f = firm as { name?: string; org_number?: string; address?: { street?: string; postcode?: string; city?: string } } | null;
  const { data: ads } = await db
    .from("adverts")
    .select("public_id,status,content,created_at")
    .eq("firm_id", caller.firmId)
    .eq("content_format", "firm-advert-v2")
    .order("created_at", { ascending: false })
    .limit(5);
  const rows = (ads ?? []) as { public_id: string | null; status: string; content: Json; created_at: string }[];
  const last = rows.find((r) => r.content && (r.content.about || r.content.web)) ?? rows[0];
  return {
    firm: { name: f?.name ?? "", orgNumber: f?.org_number ?? "", address: addressLine(f?.address ?? null) },
    profile: last ? { about: last.content.about ?? "", web: last.content.web ?? "", sector: last.content.sector ?? "", apply: last.content.apply ?? [], applyLink: last.content.applyLink ?? "", applyMail: last.content.applyMail ?? "", applyTel: last.content.applyTel ?? "" } : null,
    earlierAdverts: rows.map((r) => ({ number: r.public_id, status: r.status, title: r.content?.title ?? "", headline: r.content?.headline ?? "", created: r.created_at.slice(0, 10) })),
  };
}

async function registerSearch(q: string) {
  const org = normalizeOrgNumber(q);
  const url = org
    ? `https://data.brreg.no/enhetsregisteret/api/enheter/${org}`
    : `https://data.brreg.no/enhetsregisteret/api/enheter?navn=${encodeURIComponent(q)}&size=5`;
  const res = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (res.status === 404 || res.status === 410) return [];
  if (!res.ok) throw new Error("the register does not answer right now");
  const body = (await res.json()) as Json;
  const units = (org ? [body] : (((body._embedded as Json | undefined)?.enheter as Json[] | undefined) ?? [])) as Json[];
  return units
    .filter((u) => !u.slettedato && !u.konkurs && !u.underAvvikling && !u.underTvangsavviklingEllerTvangsopplosning)
    .map((u) => {
      const a = (u.forretningsadresse ?? {}) as { adresse?: string[]; postnummer?: string; poststed?: string };
      return { name: u.navn, orgNumber: u.organisasjonsnummer, address: addressLine({ street: (a.adresse ?? []).filter(Boolean).join(", "), postcode: a.postnummer, city: a.poststed }) };
    });
}

async function saveDraft(args: Json, caller: Caller, origin: string) {
  const db = jobbos();
  if (!db) throw new Error("unavailable");
  const answers = cleanAnswers(args.advert);
  if (!str(answers.title)) throw new Error("advert.title is required to save a draft");
  const c = country(args.country);
  const number = str(args.number, 9);
  let saved = "";
  if (number) {
    if (!DRAFT.test(number)) throw new Error("number must look like AM-123456");
    const { data: row } = await db
      .from("adverts")
      .select("id,content,status")
      .eq("public_id", number)
      .eq("firm_id", caller.firmId)
      .eq("content_format", "firm-advert-v2")
      .maybeSingle();
    const r = row as { id: string; content: Json; status: string } | null;
    if (!r) throw new Error(`no draft ${number} for this firm`);
    if (r.status !== "draft" && r.status !== "needs_fix") throw new Error(`${number} is already sent; it can no longer be changed here`);
    const { error } = await db.from("adverts").update({ content: { ...r.content, ...answers, cty: true }, updated_at: new Date().toISOString() }).eq("id", r.id);
    if (error) throw new Error("the draft could not be saved");
    saved = number;
  } else {
    const secret = randomBytes(32).toString("hex");
    const { data: d, error } = await db.rpc("save_advert_draft", { p_id: null, p_token_hash: sha256(secret), p_country: c, p_step: 18, p_content: { ...answers, cty: true } });
    const draft = (Array.isArray(d) ? d[0] : d) as { id?: string } | null;
    if (error || !draft?.id) throw new Error("the draft could not be saved");
    const { data: a, error: e2 } = await db.rpc("claim_advert_draft_for", { p_account: caller.accountId, p_id: draft.id, p_token_hash: sha256(secret), p_firm: caller.firmId });
    const advert = (Array.isArray(a) ? a[0] : a) as { public_id?: string } | null;
    if (e2 || !advert?.public_id) throw new Error("the draft could not be saved");
    saved = advert.public_id;
  }
  return {
    saved: true,
    number: saved,
    published: false,
    open: `${origin}/annonse/skriv?utkast=${saved}`,
    nextStep: "The firm opens the link, reads the draft, chooses a package and presses Send til kontroll itself. Nothing is published before ArbeidMatch approves it.",
    missing: missingFields(answers),
    problems: checkText(answers),
  };
}

export const TOOLS: Tool[] = [
  {
    name: "get_rules",
    title: "Hva som er lov i en annonse",
    description: "The rules for a job advert in the country of the job: what an advert may not demand (age, gender and the like) and what it must have. Read before writing.",
    inputSchema: { type: "object", properties: { country: { type: "string", enum: ["no", "se", "dk"], description: "Country of the job." } }, required: ["country"] },
    annotations: readOnly,
    run: async (a) => ({ country: country(a.country), rules: rulesFor(country(a.country)) }),
  },
  {
    name: "find_occupation",
    title: "Riktig yrke",
    description: "Finds the occupation in the official list the form uses (Norwegian names). Put the chosen code in advert.industry, e.g. [\"7115\"].",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "A job title, e.g. tømrer, sveiser, kokk." } }, required: ["query"] },
    annotations: readOnly,
    run: async (a) => ({ occupations: findOccupation(str(a.query, 80)) }),
  },
  {
    name: "find_place",
    title: "Riktig sted",
    description: "Finds a Norwegian place by name or 4-digit postcode, with its municipality and postcode, from the postal service's public list. Use the place name in advert.places.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "A town or a postcode." } }, required: ["query"] },
    annotations: readOnly,
    run: async (a) => ({ places: findPlace(str(a.query, 80)) }),
  },
  {
    name: "get_form_questions",
    title: "Alle spørsmålene i skjemaet",
    description: "Every question of the advert form with its key, whether it is required, and the allowed values. Use these keys and values exactly in save_draft.",
    inputSchema: { type: "object", properties: {} },
    annotations: readOnly,
    run: async () => ({ fields: FIELDS }),
  },
  {
    name: "get_firm",
    title: "Det vi allerede vet om dere",
    description: "The connected firm: name, organisation number and address, what its earlier adverts said about it, and its earlier adverts.",
    inputSchema: { type: "object", properties: {} },
    annotations: readOnly,
    run: async (_a, caller) => firmFacts(caller),
  },
  {
    name: "find_firm_in_register",
    title: "Firmaet fra registeret",
    description: "Looks a firm up in the public Norwegian register (Brønnøysund) by name or organisation number: name, number and address.",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    run: async (a) => ({ firms: await registerSearch(str(a.query, 100)) }),
  },
  {
    name: "check_advert",
    title: "En kontroll før dere sender",
    description: "Checks an advert before it is saved: sentences the rules do not allow (with what to write instead) and the required questions still empty.",
    inputSchema: { type: "object", properties: { advert: { type: "object", description: "The answers, keyed as get_form_questions says." } }, required: ["advert"] },
    annotations: readOnly,
    run: async (a) => {
      const answers = cleanAnswers(a.advert);
      return { problems: checkText(answers), missing: missingFields(answers) };
    },
  },
  {
    name: "save_draft",
    title: "Et utkast, ikke en publisering",
    description: "Saves the advert as a draft for the connected firm (or updates draft number AM-xxxxxx). It is never published or sent: the firm opens the link, reads it and sends it itself. Save only after the firm has said yes to the draft.",
    inputSchema: {
      type: "object",
      properties: {
        advert: { type: "object", description: "The answers, keyed as get_form_questions says." },
        country: { type: "string", enum: ["no", "se", "dk"] },
        number: { type: "string", description: "Optional: the AM number of a draft to update." },
      },
      required: ["advert"],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: saveDraft,
  },
];
