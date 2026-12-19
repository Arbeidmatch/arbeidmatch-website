import { randomBytes } from "crypto";
import { NextRequest } from "next/server";

import { accountFirms, claimDraft, cleanDraft, firmView, jobbos, openSession, sessionAccount, setSessionCookie } from "@/lib/annonse/firmAccount";
import { CHALLENGE_COOKIE, ES256, RS256, b64url, openChallenge, relyingParty, sealChallenge, verifyAssertion, verifyRegistration } from "@/lib/annonse/webauthn";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { logApiError } from "@/lib/secureLogger";

export const dynamic = "force-dynamic";

/**
 * Passkeys on the advert form (18.12 mockup): "Logg inn med fingeravtrykk" in
 * the sign-in sheet, and "Slå på" in the sheet after the account is created.
 * GET ?for=login|register answers the options and seals the challenge in a
 * cookie; POST checks the answer (src/lib/annonse/webauthn.ts, in-house).
 * Registering needs the firm's session; signing in opens one, as the code does.
 */
const ID = /^[A-Za-z0-9_-]{16,1400}$/;
const B64 = /^[A-Za-z0-9_-]{1,20000}$/;

function secret(): string {
  return (
    process.env.REQUEST_OTP_SECRET?.trim() ||
    process.env.EMAIL_VERIFICATION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ""
  );
}

function purpose(raw: unknown): "login" | "register" | null {
  return raw === "login" || raw === "register" ? raw : null;
}

const field = (v: unknown) => (typeof v === "string" && B64.test(v) ? v : null);

export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-passkey", 40, 15 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  const p = purpose(request.nextUrl.searchParams.get("for"));
  const rp = relyingParty(request.headers.get("host") ?? "");
  const key = secret();
  if (!p || !rp) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  if (!key) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });

  const challenge = b64url(randomBytes(32));
  let options: Record<string, unknown>;
  if (p === "register") {
    const accountId = await sessionAccount(request);
    if (!accountId) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
    const db = jobbos();
    const { data } = db ? await db.from("accounts").select("email,name").eq("id", accountId).maybeSingle() : { data: null };
    const email = String((data as { email?: string } | null)?.email ?? "");
    options = {
      challenge,
      rp: { id: rp.rpId, name: "ArbeidMatch" },
      user: { id: b64url(Buffer.from(accountId.replace(/-/g, ""), "hex")), name: email || "ArbeidMatch", displayName: String((data as { name?: string } | null)?.name || email || "ArbeidMatch") },
      pubKeyCredParams: [{ type: "public-key", alg: ES256 }, { type: "public-key", alg: RS256 }],
      authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
      attestation: "none",
      timeout: 120000,
    };
  } else {
    options = { challenge, rpId: rp.rpId, userVerification: "preferred", timeout: 120000 };
  }
  const res = noStoreJson({ ok: true, options });
  res.cookies.set(CHALLENGE_COOKIE, sealChallenge(key, p, challenge), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/annonse/passkey",
    maxAge: 300,
  });
  return res;
}

export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-passkey-post", 20, 15 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, error: "limit" }, { status: 429 });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  const p = purpose(body.for);
  const rp = relyingParty(request.headers.get("host") ?? "");
  const key = secret();
  if (!p || !rp) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  const challenge = key ? openChallenge(key, p, request.cookies.get(CHALLENGE_COOKIE)?.value) : null;
  if (!challenge) return noStoreJson({ ok: false, error: "expired" }, { status: 400 });
  const db = jobbos();
  if (!db) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });

  const done = <R extends { cookies: { set: (name: string, value: string, opts: object) => unknown } }>(res: R): R => {
    res.cookies.set(CHALLENGE_COOKIE, "", { path: "/api/annonse/passkey", maxAge: 0 });
    return res;
  };

  if (p === "register") {
    const accountId = await sessionAccount(request);
    if (!accountId) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });
    const clientDataJSON = field(body.clientDataJSON);
    const attestationObject = field(body.attestationObject);
    if (!clientDataJSON || !attestationObject) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
    let pk;
    try {
      pk = verifyRegistration({ clientDataJSON, attestationObject, challenge, rpId: rp.rpId, origins: rp.origins });
    } catch {
      return done(noStoreJson({ ok: false, error: "refused" }, { status: 400 }));
    }
    const { error } = await db.rpc("add_firm_passkey", { p_account: accountId, p_credential: pk.credentialId, p_key: pk.publicKey, p_alg: pk.alg, p_count: pk.signCount });
    if (error) {
      logApiError("annonse-passkey/register", error);
      return done(noStoreJson({ ok: false, error: "unavailable" }, { status: 502 }));
    }
    return done(noStoreJson({ ok: true }));
  }

  const id = typeof body.id === "string" && ID.test(body.id) ? body.id : null;
  const clientDataJSON = field(body.clientDataJSON);
  const authenticatorData = field(body.authenticatorData);
  const signature = field(body.signature);
  if (!id || !clientDataJSON || !authenticatorData || !signature) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
  const found = await db.rpc("passkey_for_login", { p_credential: id });
  const row = (found.data as { account_id: string; email: string; public_key: string; alg: number }[] | null)?.[0];
  if (found.error || !row) return done(noStoreJson({ ok: false, error: "unknown_key" }, { status: 404 }));
  let count: number;
  try {
    count = verifyAssertion({ clientDataJSON, authenticatorData, signature, challenge, rpId: rp.rpId, origins: rp.origins, publicKey: row.public_key, alg: row.alg }).signCount;
  } catch {
    return done(noStoreJson({ ok: false, error: "refused" }, { status: 400 }));
  }
  const used = await db.rpc("passkey_used", { p_credential: id, p_count: count });
  if (used.error || used.data !== true) return done(noStoreJson({ ok: false, error: "refused" }, { status: 400 }));

  const rows = await accountFirms(row.email);
  const firm = rows?.find((r) => r.firm_id && r.role === "admin") ?? rows?.find((r) => r.firm_id);
  if (!firm || !firm.firm_id) return done(noStoreJson({ ok: false, error: "no_firm" }, { status: 404 }));
  const token = await openSession(row.account_id);
  if (!token) return done(noStoreJson({ ok: false, error: "unavailable" }, { status: 502 }));
  const number = await claimDraft(row.account_id, firm.firm_id, cleanDraft(body.draft));
  return done(setSessionCookie(noStoreJson({ ok: true, firm: firmView(firm, row.email), number }), token));
}
