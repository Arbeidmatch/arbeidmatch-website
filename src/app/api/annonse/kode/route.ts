import { NextRequest } from "next/server";

import { cleanEmail, codeHash, jobbos } from "@/lib/annonse/firmAccount";
import { isPrivateEmail } from "@/lib/annonse/privateEmail";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { createSmtpTransporter } from "@/lib/createSmtpTransporter";
import { unsubscribeUrlFor } from "@/lib/emailSubscription";
import { firmAdvertCodeLetter } from "@/lib/emails/letters";
import { generateOtpCode } from "@/lib/request-access-otp";
import { logApiError } from "@/lib/secureLogger";

export const dynamic = "force-dynamic";

/**
 * Sends the 6-digit code of the advert form: "login" for a firm that has an
 * account, "register" for one that creates it at step "Firmaet deres". The
 * database keeps only a salted hash and limits how often one is sent.
 */
export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-kode", 10, 15 * 60 * 1000);
  if (rate.limited) {
    return noStoreJson({ ok: false, error: "limit" }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }
  let body: { email?: unknown; purpose?: unknown };
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  const email = cleanEmail(body.email);
  const purpose = body.purpose === "register" ? "register" : body.purpose === "login" ? "login" : null;
  if (!email || !purpose) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  // A firm signs in with its own domain, never a private address.
  if (isPrivateEmail(email)) return noStoreJson({ ok: false, error: "private_email" }, { status: 400 });

  const db = jobbos();
  const code = generateOtpCode();
  const hash = codeHash(code);
  const transporter = createSmtpTransporter();
  if (!db || !hash || !transporter) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });

  const { data, error } = await db.rpc("issue_signin_code", { p_email: email, p_purpose: purpose, p_code_hash: hash });
  if (error) {
    logApiError("annonse-kode/issue", error);
    return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
  }
  if (data === "cooldown") return noStoreJson({ ok: false, error: "cooldown" }, { status: 429 });
  if (data !== "ok") return noStoreJson({ ok: false, error: "limit" }, { status: 429 });

  try {
    const letter = firmAdvertCodeLetter({
      code,
      to: email,
      purpose,
      unsubscribeUrl: await unsubscribeUrlFor(email, "annonse-kode"),
    });
    await transporter.sendMail({
      from: '"ArbeidMatch" <no-reply@arbeidmatch.no>',
      to: { name: "", address: email },
      subject: letter.subject,
      html: letter.html,
    });
  } catch (mailError) {
    logApiError("annonse-kode/mail", mailError);
    return noStoreJson({ ok: false, error: "mail" }, { status: 502 });
  }
  return noStoreJson({ ok: true });
}
