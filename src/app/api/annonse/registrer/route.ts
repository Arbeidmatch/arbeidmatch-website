import { NextRequest } from "next/server";

import {
  addressLine,
  codeHash,
  claimDraft,
  cleanCode,
  cleanDraft,
  cleanEmail,
  jobbos,
  openSession,
  registerEntry,
  setSessionCookie,
  type FirmView,
} from "@/lib/annonse/firmAccount";
import { isPrivateEmail } from "@/lib/annonse/privateEmail";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { logApiError } from "@/lib/secureLogger";

export const dynamic = "force-dynamic";

const PHONE = /^\+?\d{8,15}$/;

/**
 * "Firmaet deres" on the advert form: the firm picked from the register, the
 * contact person and the invoicing, confirmed with the code sent to the login
 * address. Creates the account, the firm and its admin (jobbos migration 018),
 * signs the firm in and moves the draft into it. Before the board opens only
 * an org number on the owner's test list may register.
 */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-registrer", 10, 15 * 60 * 1000);
  if (rate.limited) {
    return noStoreJson({ ok: false, error: "limit" }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  const email = cleanEmail(body.email);
  const code = cleanCode(body.code);
  const contact = String(body.contact ?? "").trim().slice(0, 120);
  const phone = String(body.phone ?? "").replace(/[\s()-]/g, "");
  const invWay = body.invWay === "EHF" ? "ehf" : body.invWay === "E-post" ? "email" : null;
  const invMail = invWay === "email" ? cleanEmail(body.invMail) : null;
  const invRef = String(body.invRef ?? "").trim().slice(0, 60);
  const country = String(body.country ?? "no");
  if (!email || !code || !contact || !PHONE.test(phone) || !invWay || (invWay === "email" && !invMail)) {
    return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  }
  // The account and the invoice address are the firm's own, never private ones.
  if (isPrivateEmail(email) || isPrivateEmail(invMail)) return noStoreJson({ ok: false, error: "private_email" }, { status: 400 });
  // Only the Norwegian register can be searched today.
  if (country !== "no") return noStoreJson({ ok: false, error: "country" }, { status: 400 });

  const db = jobbos();
  const hash = codeHash(code);
  if (!db || !hash) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });

  // The register first, so a firm we cannot take does not spend the code.
  const found = await registerEntry(String(body.org ?? ""));
  if (found.status === "unreachable") return noStoreJson({ ok: false, error: "register_down" }, { status: 502 });
  if (found.status !== "found") return noStoreJson({ ok: false, error: found.status === "closed" ? "closed" : "missing" }, { status: 400 });
  const entry = found.entry;

  const used = await db.rpc("use_signin_code", { p_email: email, p_purpose: "register", p_code_hash: hash });
  if (used.error) {
    logApiError("annonse-registrer/code", used.error);
    return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  }
  if (used.data !== true) return noStoreJson({ ok: false, error: "wrong_code" }, { status: 400 });

  const made = await db.rpc("register_firm_by_code", {
    p_email: email,
    p_contact: contact,
    p_phone: phone,
    p_org: entry.org,
    p_name: entry.name,
    p_address: entry.address,
    p_nace: entry.nace,
    p_homepage: entry.homepage,
    p_facts: entry.facts,
    p_country: country,
    p_invoice_way: invWay,
    p_invoice_email: invMail,
    p_invoice_ref: invRef || null,
  });
  if (made.error) {
    const message = String(made.error.message ?? "");
    if (message.includes("not open yet")) return noStoreJson({ ok: false, error: "not_open" }, { status: 403 });
    if (message.includes("already registered")) return noStoreJson({ ok: false, error: "taken" }, { status: 409 });
    if (message.includes("staff account")) return noStoreJson({ ok: false, error: "staff" }, { status: 403 });
    logApiError("annonse-registrer/register", made.error);
    return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  }
  const row = (Array.isArray(made.data) ? made.data[0] : made.data) as { account_id: string; firm_id: string; status: string } | undefined;
  if (!row) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });

  const token = await openSession(row.account_id);
  if (!token) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  const number = await claimDraft(row.account_id, row.firm_id, cleanDraft(body.draft));
  const firm: FirmView = {
    orgSel: [entry.name, entry.org, addressLine(entry.address)],
    contact,
    phone,
    email,
    invWay: invWay === "ehf" ? "EHF" : "E-post",
    invMail: invMail ?? "",
    invRef,
    status: row.status,
    country,
  };
  return setSessionCookie(noStoreJson({ ok: true, firm, number }), token);
}
