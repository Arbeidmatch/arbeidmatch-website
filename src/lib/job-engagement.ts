/**
 * One view and one share per visitor, per job, per day (ORDER 602, 30 November
 * 2026), so the numbers on our job cards are honest.
 *
 * The visitor is this browser and nothing more: an httpOnly cookie holding
 * today's Oslo date and short marks of the jobs already counted today. No id,
 * no address, nothing that names a person, and it is replaced the next day. A
 * staff member (the RecOS preview cookie) and a bot are not counted at all; the
 * ATS refuses them too.
 */
export const SEEN_COOKIE = "am_jseen";
export const SEEN_MAX_AGE_SECONDS = 2 * 24 * 60 * 60;
const MAX_MARKS = 300;

export type EngagementAction = "view" | "share";

const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|curl|wget|python|node-fetch|axios|monitor|uptime/i;

/** No user agent, or one that says it is a machine. */
export function isBotAgent(userAgent: string | null | undefined): boolean {
  return !userAgent || BOT_UA.test(userAgent);
}

/** Today in Oslo, YYYY-MM-DD: the day the count resets on. */
export function osloDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function mark(action: EngagementAction, jobId: string): string {
  return `${action === "view" ? "v" : "s"}${jobId.replace(/[^0-9a-f]/gi, "").slice(0, 16).toLowerCase()}`;
}

function marksOf(cookie: string | null | undefined, day: string): string[] {
  const [cookieDay, list] = String(cookie ?? "").split("|");
  if (cookieDay !== day || !list) return [];
  return list.split(".").filter((m) => /^[vs][0-9a-f]{1,16}$/.test(m));
}

/**
 * Whether this is the first `action` on this job today, and the cookie value to
 * keep when it is counted. A cookie from yesterday is read as empty.
 */
export function firstToday(
  cookie: string | null | undefined,
  action: EngagementAction,
  jobId: string,
  day: string,
): { first: boolean; cookie: string } {
  const marks = marksOf(cookie, day);
  const m = mark(action, jobId);
  if (marks.includes(m)) return { first: false, cookie: `${day}|${marks.join(".")}` };
  const next = [...marks, m].slice(-MAX_MARKS);
  return { first: true, cookie: `${day}|${next.join(".")}` };
}
