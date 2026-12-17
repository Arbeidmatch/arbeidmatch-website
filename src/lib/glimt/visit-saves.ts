import { RECOS_BASE } from "@/components/candidate-login/candidateLoginRules";

/**
 * ORDER 959: THE JOBS SAVED IN GLIMT FOR THIS VISIT.
 *
 * His words, 10 December 2026: "se salveaza temporar joburile in acel save daca
 * nu are cont si daca si creeaza sa fie puse in profilul lui, daca termina
 * sesiunea sa se stearga cele salvate".
 *
 * A visitor without an account can save any job. The ids are kept in this tab's
 * sessionStorage only (our own jobs and public adverts apart), so they last
 * through a reload and a trip to the job list and are gone with the tab. Never
 * localStorage, never a cookie, never a server, never tied to a person. When the
 * same tab comes back to the site signed in, our own jobs are written once into
 * the candidate's saved jobs through RecOS's saved-job route with his own
 * session, and leave the set.
 */
export const VISIT_SAVES_KEY = "glimt-visit-saves";

/** RecOS's saved-job route for several jobs, called with the candidate's own session cookie. */
export const PROFILE_SAVES_URL = `${RECOS_BASE}/api/public/jobs/save`;

export type SaveKind = "own" | "advert";
export type VisitSaves = { own: string[]; adverts: string[]; told: boolean; tries: number };
type Store = Pick<Storage, "getItem" | "setItem">;

const EMPTY: VisitSaves = { own: [], adverts: [], told: false, tries: 0 };

function storeOf(storage?: Store): Store | null {
  try {
    return storage ?? globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

const ids = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 200))] : []);

export function readVisitSaves(storage?: Store): VisitSaves {
  try {
    const raw = storeOf(storage)?.getItem(VISIT_SAVES_KEY);
    if (!raw) return { ...EMPTY };
    const v = JSON.parse(raw) as Record<string, unknown>;
    const tries = typeof v.tries === "number" && Number.isFinite(v.tries) && v.tries > 0 ? Math.floor(v.tries) : 0;
    return { own: ids(v.own), adverts: ids(v.adverts), told: v.told === true, tries };
  } catch {
    return { ...EMPTY };
  }
}

function write(next: VisitSaves, storage?: Store) {
  try {
    storeOf(storage)?.setItem(VISIT_SAVES_KEY, JSON.stringify(next));
  } catch {
    // Without storage the saves last as long as the page.
  }
}

const listOf = (kind: SaveKind) => (kind === "own" ? "own" : "adverts");

export function isVisitSaved(kind: SaveKind, id: string, storage?: Store): boolean {
  return readVisitSaves(storage)[listOf(kind)].includes(id);
}

export function setVisitSaved(kind: SaveKind, id: string, on: boolean, storage?: Store): VisitSaves {
  const s = readVisitSaves(storage);
  const key = listOf(kind);
  const list = s[key].filter((x) => x !== id);
  const next = { ...s, [key]: on ? [...list, id] : list };
  write(next, storage);
  return next;
}

/** Whether the window "Saved for this visit" has been shown in this visit; it opens once. */
export function visitTold(storage?: Store): boolean {
  return readVisitSaves(storage).told;
}

export function markVisitTold(storage?: Store) {
  write({ ...readVisitSaves(storage), told: true }, storage);
}

/** The approved words (boards Phone-saved-message and Main-saved-message, and the caption for a signed-in person). */
export const VISIT_NOTE = "Saved for this visit";
export const PROFILE_NOTE = "Saved. Find it in your profile";

export type SaveStep = "unsave" | "none" | "profile" | "window" | "note";

/**
 * What a press on Save (or a swipe to the left) does. A saved job is taken off by a press and left as it is by a
 * swipe. A signed-in candidate's own job goes to the profile. A visitor's first save of the visit opens the window
 * "Saved for this visit"; every other save, and a signed-in person's public advert, shows the short message.
 */
export function saveStep(c: { saved: boolean; swipe: boolean; advert: boolean; signedIn: boolean; told: boolean }): SaveStep {
  if (c.saved) return c.swipe ? "none" : "unsave";
  if (!c.advert && c.signedIn) return "profile";
  return !c.signedIn && !c.told ? "window" : "note";
}

/** RecOS's answer to a save: the jobs written and the ones no longer open; null when it failed. */
export type ProfileAnswer = { saved: string[]; closed: string[] } | null;
type Fetcher = (url: string, init: RequestInit) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** Writes (or with on=false removes) our own jobs on the signed-in candidate's profile, with his own session. */
export async function sendProfileSaves(jobIds: string[], on = true, fetcher: Fetcher = fetch): Promise<ProfileAnswer> {
  try {
    const res = await fetcher(PROFILE_SAVES_URL, {
      method: on ? "POST" : "DELETE",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobIds }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { saved?: unknown; closed?: unknown; removed?: unknown } | null;
    if (!data) return null;
    return on ? { saved: ids(data.saved), closed: ids(data.closed) } : { saved: ids(data.removed), closed: [] };
  } catch {
    return null;
  }
}

/** After this many failed tries in a visit the person is told; the set stays and is tried again on the next page. */
export const CARRY_TRIES_BEFORE_TOLD = 2;
export const CARRY_FAILED_TEXT = "We could not move your saved jobs. Save them again from the job.";

export type CarryResult = "nothing" | "not-signed-in" | "moved" | "retry" | "failed";

/** RecOS takes at most this many job ids in one call; a longer set moves over the next pages of the visit. */
export const CARRY_MAX_IDS = 50;

/** Said on the window when jobs of the visit set were written into the profile (detail: their ids). */
export const VISIT_MOVED_EVENT = "am-glimt-visit-moved";

/**
 * The carry-over: when this tab holds own jobs saved for the visit and RecOS says the browser is signed in as
 * a candidate, they are sent once, in one call. What RecOS wrote or answered as closed leaves the set; the rest
 * stays. A failure is counted; from the second one on the answer is "failed" and the error is logged.
 */
export async function carryVisitSaves(opts: { signedIn: () => Promise<boolean>; send?: (ids: string[]) => Promise<ProfileAnswer>; storage?: Store; log?: (msg: string) => void; onMoved?: (saved: string[]) => void }): Promise<CarryResult> {
  const first = readVisitSaves(opts.storage);
  if (!first.own.length) return "nothing";
  if (!(await opts.signedIn())) return "not-signed-in";
  const sending = first.own.slice(0, CARRY_MAX_IDS);
  const answer = await (opts.send ?? ((jobIds: string[]) => sendProfileSaves(jobIds)))(sending);
  const now = readVisitSaves(opts.storage);
  if (!answer) {
    const tries = now.tries + 1;
    write({ ...now, tries }, opts.storage);
    if (tries < CARRY_TRIES_BEFORE_TOLD) return "retry";
    (opts.log ?? console.error)(`[glimt] saved jobs not moved into the profile (try ${tries})`);
    return "failed";
  }
  const done = new Set([...answer.saved, ...answer.closed].map((id) => id.toLowerCase()));
  write({ ...now, own: now.own.filter((id) => !(sending.includes(id) && done.has(id.toLowerCase()))), tries: 0 }, opts.storage);
  const saved = sending.filter((id) => answer.saved.some((x) => x.toLowerCase() === id.toLowerCase()));
  if (saved.length) opts.onMoved?.(saved);
  return "moved";
}
