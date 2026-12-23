import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * ORDER 1287, DATA AND APPROVALS: the Help chat answers only once the privacy notice v20 has its paragraph on
 * the chat, approved and published. Until then it is OFF in production, and ON only for a test session: a
 * browser that holds the test cookie, which only a caller with the site's server secret can obtain
 * (/api/help-chat/switch). With the switch off, the button opens the Contact us shell it had before.
 */
export const HELP_CHAT_PUBLIC = false;

export const HELP_CHAT_TEST_COOKIE = "am_help_chat_test";
/** A test session lasts two hours. */
export const HELP_CHAT_TEST_SECONDS = 2 * 60 * 60;

function secret(): string | null {
  return process.env.ATS_EMAIL_SECRET?.trim() || null;
}

function sign(expires: number, key: string): string {
  return createHmac("sha256", key).update(`help-chat-test:${expires}`).digest("hex");
}

/** The cookie's value for a test session that ends at `expires` (seconds), or null without a secret. */
export function testCookieValue(expires: number): string | null {
  const key = secret();
  return key ? `${expires}.${sign(expires, key)}` : null;
}

export function testCookieValid(value: string | undefined, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  const key = secret();
  if (!key || !value) return false;
  const [rawExp, mac] = value.split(".");
  const expires = Number(rawExp);
  if (!Number.isInteger(expires) || expires < nowSeconds || !mac) return false;
  const want = Buffer.from(sign(expires, key));
  const got = Buffer.from(mac);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Whether the chat answers for this request. */
export function helpChatOn(cookieValue: string | undefined): boolean {
  return HELP_CHAT_PUBLIC || testCookieValid(cookieValue);
}

export function secretMatches(given: string | null): boolean {
  const key = secret();
  if (!key || !given) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(given.trim());
  return a.length === b.length && timingSafeEqual(a, b);
}

/** For a page: whether the chat answers for the browser that asked for it. */
export async function helpChatOnForRequest(): Promise<boolean> {
  if (HELP_CHAT_PUBLIC) return true;
  const { cookies } = await import("next/headers");
  const store = await cookies();
  return testCookieValid(store.get(HELP_CHAT_TEST_COOKIE)?.value);
}
