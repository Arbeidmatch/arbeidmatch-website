import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { NextRequest, NextResponse } from "next/server";

import { normalizeOrgNumber } from "@/lib/orgNumber";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";

/**
 * Sign-in and registration of a firm on the advert form (arbeidmatch.no/annonse/skriv),
 * against the JobbOS schema of the shared database (jobbos migration 018). Every call
 * runs with the service role; the browser holds only an httpOnly session cookie.
 */

export const FIRM_COOKIE = "am_firm";
const SESSION_DAYS = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET = /^[0-9a-f]{64}$/;
// One plain address: no list separators, quotes or query characters, a domain of plain labels.
const MAIL = /^[a-z0-9._+'-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

export function jobbos() {
  const db = getSupabaseAdminClient();
  return db ? db.schema("jobbos") : null;
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * The salted hash the database keeps of a sign-in code. The salt is a secret
 * only this server holds: the code secret when it is set, else the service key.
 */
export function codeHash(code: string): string | null {
  const salt =
    process.env.REQUEST_OTP_SECRET?.trim() ||
    process.env.EMAIL_VERIFICATION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";
  return salt ? sha256(`${salt}:jobbos-code:${code}`) : null;
}

export function cleanEmail(raw: unknown): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  return email.length <= 254 && MAIL.test(email) ? email : null;
}

export function cleanCode(raw: unknown): string | null {
  const code = String(raw ?? "").replace(/\D/g, "");
  return code.length === 6 ? code : null;
}

/** The draft the browser wrote before it had an account: its id and its secret. */
export function cleanDraft(raw: unknown): { id: string; hash: string } | null {
  if (!raw || typeof raw !== "object") return null;
  const { id, secret } = raw as { id?: unknown; secret?: unknown };
  const i = String(id ?? "");
  const s = String(secret ?? "");
  return UUID.test(i) && SECRET.test(s) ? { id: i, hash: sha256(s) } : null;
}

/** The firm as the form shows it: [name, org number, address line]. */
export type FirmView = {
  orgSel: [string, string, string];
  contact: string;
  phone: string;
  email: string;
  invWay: "EHF" | "E-post" | "";
  invMail: string;
  invRef: string;
  status: string;
  country: string;
};

type AccountFirmRow = {
  account_id: string;
  account_name: string | null;
  phone: string | null;
  firm_id: string | null;
  firm_name: string | null;
  org_number: string | null;
  address: { street?: string; postcode?: string; city?: string } | null;
  role: string | null;
  status: string | null;
  invoice_way: string | null;
  invoice_email: string | null;
  invoice_ref: string | null;
  country: string | null;
};

export function addressLine(a: { street?: string; postcode?: string; city?: string } | null | undefined): string {
  if (!a) return "";
  const place = [a.postcode, a.city].filter(Boolean).join(" ");
  return [a.street, place].filter(Boolean).join(", ");
}

export async function accountFirms(email: string): Promise<AccountFirmRow[] | null> {
  const db = jobbos();
  if (!db) return null;
  const { data, error } = await db.rpc("account_firms", { p_email: email });
  if (error) return null;
  return (data ?? []) as AccountFirmRow[];
}

export function firmView(row: AccountFirmRow, email: string): FirmView {
  return {
    orgSel: [row.firm_name ?? "", row.org_number ?? "", addressLine(row.address)],
    contact: row.account_name ?? "",
    phone: row.phone ?? "",
    email,
    invWay: row.invoice_way === "ehf" ? "EHF" : row.invoice_way === "email" ? "E-post" : "",
    invMail: row.invoice_email ?? "",
    invRef: row.invoice_ref ?? "",
    status: row.status ?? "",
    country: row.country ?? "no",
  };
}

/** Opens a session for the account. Answers its token, or null. */
export async function openSession(accountId: string): Promise<string | null> {
  const db = jobbos();
  if (!db) return null;
  const token = randomBytes(32).toString("hex");
  const { error } = await db.rpc("open_firm_session", { p_account: accountId, p_token_hash: sha256(token) });
  return error ? null : token;
}

/** Puts the session token in the response's httpOnly cookie. */
export function setSessionCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set(FIRM_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return response;
}

/** The account the request's cookie belongs to, while its session lives. */
export async function sessionAccount(request: NextRequest): Promise<string | null> {
  const token = request.cookies.get(FIRM_COOKIE)?.value ?? "";
  if (!SECRET.test(token)) return null;
  const db = jobbos();
  if (!db) return null;
  const { data, error } = await db.rpc("firm_session_account", { p_token_hash: sha256(token) });
  return error || !data ? null : String(data);
}

/** The signed-in account with its firm (admin first), from the session cookie. Null when signed out. */
export async function sessionFirm(
  request: NextRequest,
): Promise<{ accountId: string; firmId: string; view: FirmView } | null> {
  const accountId = await sessionAccount(request);
  if (!accountId) return null;
  const db = jobbos();
  if (!db) return null;
  const { data, error } = await db.from("accounts").select("email").eq("id", accountId).maybeSingle();
  const email = error || !data ? "" : String((data as { email?: string }).email ?? "");
  if (!email) return null;
  const rows = await accountFirms(email);
  const row = rows?.find((r) => r.firm_id && r.role === "admin") ?? rows?.find((r) => r.firm_id);
  if (!row || !row.firm_id) return null;
  return { accountId, firmId: row.firm_id, view: firmView(row, email) };
}

/** Moves the draft into the firm as its draft advert. Answers the advert number, or null. */
export async function claimDraft(accountId: string, firmId: string, draft: { id: string; hash: string } | null): Promise<string | null> {
  if (!draft) return null;
  const db = jobbos();
  if (!db) return null;
  const { data, error } = await db.rpc("claim_advert_draft_for", {
    p_account: accountId,
    p_id: draft.id,
    p_token_hash: draft.hash,
    p_firm: firmId,
  });
  if (error || !data) return null;
  const row = (Array.isArray(data) ? data[0] : data) as { public_id?: string | null } | undefined;
  return row?.public_id ?? null;
}

export type RegisterEntry = {
  org: string;
  name: string;
  address: { street: string; postcode: string; city: string; countryCode: string | null };
  nace: string | null;
  homepage: string | null;
  facts: Record<string, unknown>;
  test: boolean;
};

/**
 * A firm from the Norwegian register (data.brreg.no), or from the owner's test list.
 * "closed" is a unit that is deleted, bankrupt or being wound up, or not in Norway.
 */
export async function registerEntry(
  orgRaw: string,
): Promise<{ status: "found"; entry: RegisterEntry } | { status: "missing" | "closed" | "unreachable" }> {
  const org = normalizeOrgNumber(orgRaw);
  if (!org) return { status: "missing" };
  const db = jobbos();
  if (db) {
    const { data } = await db.from("test_org_numbers").select("org_number,name").eq("org_number", org).maybeSingle();
    if (data) {
      const row = data as { org_number: string; name: string };
      return {
        status: "found",
        entry: {
          org,
          name: row.name,
          address: { street: "", postcode: "", city: "", countryCode: "NO" },
          nace: null,
          homepage: null,
          facts: { orgNumber: org, name: row.name, test: true },
          test: true,
        },
      };
    }
  }
  let entity: Record<string, any>;
  try {
    const response = await fetch(`https://data.brreg.no/enhetsregisteret/api/enheter/${org}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 404 || response.status === 410) return { status: "missing" };
    if (!response.ok) return { status: "unreachable" };
    entity = (await response.json()) as Record<string, any>;
  } catch {
    return { status: "unreachable" };
  }
  const a = entity.forretningsadresse ?? entity.postadresse ?? {};
  const countryCode = a.landkode ? String(a.landkode) : null;
  const closed =
    Boolean(entity.slettedato) ||
    Boolean(entity.konkurs) ||
    Boolean(entity.underAvvikling) ||
    Boolean(entity.underTvangsavviklingEllerTvangsopplosning) ||
    (countryCode !== null && countryCode !== "NO");
  if (closed) return { status: "closed" };
  const street = Array.isArray(a.adresse) ? a.adresse.filter(Boolean).join(", ") : String(a.adresse ?? "");
  const nace = entity.naeringskode1?.kode ? String(entity.naeringskode1.kode) : null;
  const homepage = entity.hjemmeside ? String(entity.hjemmeside) : null;
  const name = String(entity.navn ?? "");
  return {
    status: "found",
    entry: {
      org,
      name,
      address: { street, postcode: String(a.postnummer ?? ""), city: String(a.poststed ?? ""), countryCode },
      nace,
      homepage,
      facts: { orgNumber: org, name, countryCode, naceCode: nace, homepage, bankrupt: false, underLiquidation: false, deleted: false },
      test: false,
    },
  };
}
