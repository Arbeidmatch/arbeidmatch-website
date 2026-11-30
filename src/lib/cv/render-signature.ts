import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * RecOS asks this site to render a CV the candidate saved from the builder
 * (30 November 2026). The call carries an HMAC over "<timestamp>.<body>",
 * made with CV_BUILDER_RENDER_SECRET, the same value in both projects, in the
 * same shape as signHandoff in handoff.ts. RecOS signs it in
 * lib/cv-builder/cv-builder-rules.ts; both test files pin one vector.
 */

export const CV_BUILDER_RENDER_SECRET_ENV = "CV_BUILDER_RENDER_SECRET";
export const CV_RENDER_TIMESTAMP_HEADER = "x-cv-render-timestamp";
export const CV_RENDER_SIGNATURE_HEADER = "x-cv-render-signature";

/** How old a signed call may be, and how far ahead of our clock. */
export const CV_RENDER_MAX_AGE_SEC = 300;
export const CV_RENDER_MAX_SKEW_SEC = 60;

export function renderSecret(): string | null {
  return process.env[CV_BUILDER_RENDER_SECRET_ENV]?.trim() || null;
}

export function signCvRender(secret: string, timestampSec: number, body: string): string {
  return createHmac("sha256", secret).update(`${timestampSec}.${body}`).digest("hex");
}

export function verifyCvRender(
  secret: string | null,
  input: { timestamp: string | null; signature: string | null; body: string },
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!secret || !input.signature || !input.timestamp || !/^\d{9,11}$/.test(input.timestamp)) return false;
  const ts = Number(input.timestamp);
  if (nowSec - ts > CV_RENDER_MAX_AGE_SEC || ts - nowSec > CV_RENDER_MAX_SKEW_SEC) return false;
  const expected = Buffer.from(signCvRender(secret, ts, input.body), "utf8");
  const given = Buffer.from(input.signature, "utf8");
  return expected.length === given.length && timingSafeEqual(expected, given);
}
