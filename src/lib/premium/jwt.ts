import { SignJWT, jwtVerify } from "jose";

export const PREMIUM_JWT_SECRET_MISSING =
  "PREMIUM_JWT_SECRET is not configured: premium tokens cannot be signed or verified, so paid premium access is refused.";

/** The problem with the premium signing secret, or null when it is set. */
export function premiumJwtSecretProblem(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.PREMIUM_JWT_SECRET?.trim() ? null : PREMIUM_JWT_SECRET_MISSING;
}

// ORDER 780: the secret was missing in production for two weeks and nobody was told.
// Say it in the server log the moment this module loads in production.
if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV === "production") {
  const problem = premiumJwtSecretProblem();
  if (problem) console.error(`[premium] ${problem}`);
}

function getSecret(): Uint8Array {
  const problem = premiumJwtSecretProblem();
  if (problem) throw new Error(problem);
  return new TextEncoder().encode(process.env.PREMIUM_JWT_SECRET!.trim());
}

export async function signPremiumJwt(params: {
  email: string;
  plan?: string;
  /** e.g. "24h", "30d" */
  expiresIn?: string;
  /** Absolute expiry (preferred for trials aligned to trial_ends_at). */
  expiresAt?: Date;
}): Promise<string> {
  const secret = getSecret();
  const builder = new SignJWT({ plan: params.plan ?? "trial" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(params.email.trim().toLowerCase())
    .setIssuedAt();

  if (params.expiresAt) {
    builder.setExpirationTime(params.expiresAt);
  } else if (params.expiresIn) {
    builder.setExpirationTime(params.expiresIn);
  } else {
    builder.setExpirationTime("24h");
  }

  return builder.sign(secret);
}

export async function verifyPremiumJwt(token: string): Promise<{ email: string; plan?: string }> {
  const secret = getSecret();
  const { payload } = await jwtVerify(token, secret);
  const email = typeof payload.sub === "string" ? payload.sub : "";
  if (!email) throw new Error("Invalid token subject.");
  return { email, plan: typeof payload.plan === "string" ? payload.plan : undefined };
}
