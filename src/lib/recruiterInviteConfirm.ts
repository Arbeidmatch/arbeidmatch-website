import { createHash, randomBytes } from "node:crypto";

import { siteOrigin } from "@/lib/cv/org";

/**
 * The confirm-by-link step of "Request invitation" (ORDER 1039). The token goes
 * out in the letter only; the table keeps its sha256, so a read of the table
 * cannot confirm anything.
 */

export const CONFIRM_LINK_TTL_MS = 48 * 60 * 60 * 1000;
/** An unconfirmed request younger than this is not mailed again. */
export const RESEND_PAUSE_MS = 24 * 60 * 60 * 1000;

export function newConfirmToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashConfirmToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** A token as newConfirmToken makes it: 43 base64url characters. */
export function isWellFormedConfirmToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function recruiterConfirmUrl(token: string): string {
  return `${siteOrigin()}/recruiter-network/confirm?token=${encodeURIComponent(token)}`;
}
