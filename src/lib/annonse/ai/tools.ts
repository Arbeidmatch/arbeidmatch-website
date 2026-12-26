import "server-only";

import { randomBytes } from "node:crypto";

import { jobbos, sha256 } from "@/lib/annonse/firmAccount";

import { BRANSJER, FIELDS, cleanAnswers, findOccupation, findPlace, missingFields } from "./form";
import { adPrice, advertStatus } from "./insight";
import type { Caller, Scope } from "./oauth";
import { REQUEST_SCHEMA, saveRequestDraft } from "./requestDraft";
import { checkText, rulesFor, type Country } from "./rules";

/**
 * What the firm's assistant may do at arbeidmatch.no/mcp. Under every yes: read
 * the form's own public lists and rules and write this firm's draft advert
 * (ORDER 1275: "sa nu poata face altceva ai ul lor sa nu aiba acces la
 * altceva"). Under a yes given since 26 December 2026 (ORDER 1334) also: the
 * price of an advert, the status and clicks of the firm's own adverts, and a
 * draft of a recruitment request. Nothing here publishes, sends or spends, and
 * nothing reads a candidate, an application, an invoice or another firm.
 */

type Json = Record<string, unknown>;
export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  annotations: Json;
  /** The part of the firm's yes this tool needs. */
  scope: Scope;
  run: (args: Json, caller: Caller, origin: string) => Promise<unknown>;
};

const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const country = (v: unknown): Country => (v === "se" || v === "dk" ? v : "no");
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

const DRAFT = /^AM-\d{6}$/;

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
    scope: "adverts",
    run: async (a) => ({ country: country(a.country), rules: rulesFor(country(a.country)) }),
  },
  {
    name: "find_occupation",
    title: "Riktig yrke",
    description: "Finds the occupation in the official list the form uses (Norwegian names). Put the chosen code in advert.industry, e.g. [\"7115\"].",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "A job title, e.g. tømrer, sveiser, kokk." } }, required: ["query"] },
    annotations: readOnly,
    scope: "adverts",
    run: async (a) => ({ occupations: findOccupation(str(a.query, 80)) }),
  },
  {
    name: "find_place",
    title: "Riktig sted",
    description: "Finds a Norwegian place by name or 4-digit postcode, with its municipality and postcode, from the postal service's public list. Use the place name in advert.places.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "A town or a postcode." } }, required: ["query"] },
    annotations: readOnly,
    scope: "adverts",
    run: async (a) => ({ places: findPlace(str(a.query, 80)) }),
  },
  {
    name: "get_form_questions",
    title: "Alle spørsmålene i skjemaet",
    description: "Every question of the advert form with its key, whether it is required, and the allowed values. Use these keys and values exactly in save_draft.",
    inputSchema: { type: "object", properties: {} },
    annotations: readOnly,
    scope: "adverts",
    run: async () => ({ fields: FIELDS }),
  },
  {
    name: "check_advert",
    title: "En kontroll før dere sender",
    description: "Checks an advert before it is saved: sentences the rules do not allow (with what to write instead) and the required questions still empty.",
    inputSchema: { type: "object", properties: { advert: { type: "object", description: "The answers, keyed as get_form_questions says." } }, required: ["advert"] },
    annotations: readOnly,
    scope: "adverts",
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
    scope: "adverts",
    run: saveDraft,
  },
  {
    name: "get_ad_price",
    title: "Hva en annonse koster",
    description: "The price of one advert in NOK excluding VAT, for the packages Basis, Synlig and Maks. Give the bransje, or the occupation code from find_occupation. Quote prices only from here.",
    inputSchema: {
      type: "object",
      properties: {
        country: { type: "string", description: "Country of the job: no, se or dk." },
        bransje: { type: "string", enum: BRANSJER },
        occupation: { type: "string", description: "Four-digit code from find_occupation, instead of bransje." },
        days: { type: "integer", enum: [15, 30, 60, 90], description: "How long the advert is live." },
      },
      required: ["country", "days"],
    },
    annotations: readOnly,
    scope: "insight",
    run: adPrice,
  },
  {
    name: "get_advert_status",
    title: "Firmaets egne annonser",
    description: "The connected firm's own adverts, drafts included, newest first: number, title, status, live dates, and views and apply clicks in total and for the last 7 days. Give an AM number for one advert.",
    inputSchema: { type: "object", properties: { number: { type: "string", description: "Optional: AM-123456." } } },
    annotations: readOnly,
    scope: "insight",
    run: advertStatus,
  },
  {
    name: "save_request_draft",
    title: "Et utkast til forespørsel om rekruttering",
    description: "Saves a draft of a recruitment request to ArbeidMatch for the connected firm. Nothing is sent: a person at the firm opens the link, reads it, fills in their own contact details and sends it. Save only after the firm has said yes to the text. No names, e-mail addresses or phone numbers.",
    inputSchema: REQUEST_SCHEMA,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    scope: "requests",
    run: saveRequestDraft,
  },
];

/** The only names /mcp answers; any other name is refused there. */
export const TOOL_NAMES = TOOLS.map((t) => t.name);

/** Tools an earlier version offered: refused by name, never run (ORDER 1275). */
export const REMOVED_TOOLS = ["get_firm", "find_firm_in_register", "get_advert_stats", "get_bundle"];
