import { NextRequest } from "next/server";

import {
  accountFirms,
  codeHash,
  claimDraft,
  cleanCode,
  cleanDraft,
  cleanEmail,
  firmView,
  jobbos,
  openSession,
  setSessionCookie,
} from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { logApiError } from "@/lib/secureLogger";

export const dynamic = "force-dynamic";

/**
 * "Logg inn" on the advert form: the code from the letter signs the firm in, the
 * draft written so far becomes the firm's draft advert, and the form gets the
 * firm and invoicing from the account. An address with an account but no firm
 * answers no_firm: the firm is then registered at "Firmaet deres".
 */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-logg-inn", 20, 15 * 60 * 1000);
  if (rate.limited) {
    return noStoreJson({ ok: false, error: "limit" }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }
  let body: { email?: unknown; code?: unknown; draft?: unknown };
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  const email = cleanEmail(body.email);
  const code = cleanCode(body.code);
  if (!email || !code) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });

  const db = jobbos();
  const hash = codeHash(code);
  if (!db || !hash) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });

  const used = await db.rpc("use_signin_code", { p_email: email, p_purpose: "login", p_code_hash: hash });
  if (used.error) {
    logApiError("annonse-logg-inn/code", used.error);
    return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  }
  if (used.data !== true) return noStoreJson({ ok: false, error: "wrong_code" }, { status: 400 });

  const rows = await accountFirms(email);
  if (!rows) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  const row = rows.find((r) => r.firm_id && r.role === "admin") ?? rows.find((r) => r.firm_id);
  if (!row || !row.firm_id) return noStoreJson({ ok: false, error: "no_firm" }, { status: 404 });

  const token = await openSession(row.account_id);
  if (!token) return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  const number = await claimDraft(row.account_id, row.firm_id, cleanDraft(body.draft));
  return setSessionCookie(noStoreJson({ ok: true, firm: firmView(row, email), number }), token);
}
