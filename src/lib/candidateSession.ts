import { RECOS_BASE, safeNext } from "@/components/candidate-login/candidateLoginRules";

/**
 * IS THIS BROWSER SIGNED IN AS A CANDIDATE (8 December 2026).
 *
 * His words: "cand este logat candidatul sa nu mai fie nevoie sa se logeze din
 * nou ca sa poata aplica" and "sa nu fie trasee lungi pentru aplicare ci cat
 * mai scurte".
 *
 * The candidate's session lives in RecOS's own cookies, on its host, so this
 * site cannot read it. RecOS already answers the question for our two site
 * addresses: the GET of its CV builder door says 200 { signedIn: true } to a
 * browser that carries a candidate session and 401 or 403 to everybody else,
 * and nothing personal either way. The cookie is same-site, so it travels with
 * a credentialed call from this site. No new door was made for this.
 *
 * Anything but a clear yes is a no: a refusal, a timeout, an unreachable
 * RecOS. A no only means the person is shown the sign-in or create choice, as
 * before, so a wrong no costs a step and a wrong yes is not possible here
 * (and a session that ended in between is sent to the sign-in by RecOS itself,
 * with the job kept).
 */
export const CANDIDATE_SESSION_CHECK_URL = `${RECOS_BASE}/api/public/candidate-cv-builder`;

type Fetcher = (url: string, init: RequestInit) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** One question to RecOS; true only when it says so in as many words. */
export async function askCandidateSignedIn(fetcher: Fetcher = fetch, timeoutMs = 4000): Promise<boolean> {
  try {
    const res = await fetcher(CANDIDATE_SESSION_CHECK_URL, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as { signedIn?: unknown } | null;
    return data?.signedIn === true;
  } catch {
    return false;
  }
}

const YES_KEY = "arbeidmatch.candidateSession.yes";
/** A yes is kept for the tab this long; a no is asked again after a minute. */
const YES_MS = 10 * 60 * 1000;
const NO_MS = 60 * 1000;

let asked: { at: number; answer: Promise<boolean>; settled: boolean | null } | null = null;

function rememberedYes(now: number): boolean {
  try {
    const at = Number(globalThis.sessionStorage?.getItem(YES_KEY) ?? 0);
    return at > 0 && now - at < YES_MS;
  } catch {
    return false;
  }
}

function remember(yes: boolean, now: number) {
  try {
    if (yes) globalThis.sessionStorage?.setItem(YES_KEY, String(now));
    else globalThis.sessionStorage?.removeItem(YES_KEY);
  } catch {
    /* storage blocked: the question is asked again on the next page */
  }
}

/**
 * The same question, asked once for all the Apply buttons of a page. Safe to
 * call early (when the button is approached) and again on the press.
 */
export function candidateSignedIn(fetcher: Fetcher = fetch, now: number = Date.now()): Promise<boolean> {
  if (rememberedYes(now)) return Promise.resolve(true);
  if (asked && (asked.settled === null || asked.settled === true || now - asked.at < NO_MS)) return asked.answer;
  const entry: NonNullable<typeof asked> = { at: now, settled: null, answer: Promise.resolve(false) };
  entry.answer = askCandidateSignedIn(fetcher).then((yes) => {
    entry.settled = yes;
    remember(yes, Date.now());
    return yes;
  });
  asked = entry;
  return entry.answer;
}

/** The answer if it comes within `ms`, otherwise a no: Apply never waits on RecOS longer than this. */
export function within(answer: Promise<boolean>, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), ms);
    answer.then(
      (yes) => {
        clearTimeout(timer);
        resolve(yes);
      },
      () => {
        clearTimeout(timer);
        resolve(false);
      },
    );
  });
}

/** For the tests: forget what was asked. */
export function forgetCandidateSession() {
  asked = null;
  remember(false, 0);
}

/**
 * Where a signed-in candidate goes: the page of the portal the sign-in link
 * was leading to (`next`), on RecOS, with the same query. Only a page of the
 * portal is ever accepted; anything else has no direct road.
 */
export function portalHrefFromLogin(loginHref: string): string | null {
  try {
    const next = safeNext(new URL(loginHref, "https://www.arbeidmatch.no").searchParams.get("next"));
    return next ? `${RECOS_BASE}${next}` : null;
  } catch {
    return null;
  }
}

/** The direct road of an Apply button: only ever the apply page of a job. */
export function directApplyHref(loginHref: string): string | null {
  const href = portalHrefFromLogin(loginHref);
  return href && href.startsWith(`${RECOS_BASE}/candidate/apply/`) ? href : null;
}

const FORWARD_KEY = "arbeidmatch.candidateSession.forwardedAt";
const FORWARD_MS = 30 * 1000;

/**
 * The sign-in page's own shortcut: somebody already signed in who opens it on
 * the way to a page of the portal is sent on to that page. Never with a gate
 * token (a profile being finished) or an error to show (RecOS has just sent
 * the person here, so sending them back would turn in a circle).
 */
export function signInForwardHref(params: { get(name: string): string | null }): string | null {
  if ((params.get("gate") ?? "").trim() || (params.get("error") ?? "").trim()) return null;
  const next = safeNext(params.get("next"));
  return next ? `${RECOS_BASE}${next}` : null;
}

/** At most one forward per half minute in a tab, so two pages that disagree can never bounce a person between them. */
export function mayForwardNow(now: number = Date.now()): boolean {
  try {
    const store = globalThis.sessionStorage;
    // No storage, no memory of the last forward: the person signs in on the page instead.
    if (!store) return false;
    const last = Number(store.getItem(FORWARD_KEY) ?? 0);
    if (last > 0 && now - last < FORWARD_MS) return false;
    store.setItem(FORWARD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
