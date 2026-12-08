import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

import {
  CANDIDATE_SESSION_CHECK_URL,
  askCandidateSignedIn,
  candidateSignedIn,
  directApplyHref,
  forgetCandidateSession,
  mayForwardNow,
  portalHrefFromLogin,
  signInForwardHref,
  within,
} from "./candidateSession";

/**
 * A SIGNED-IN CANDIDATE IS NOT ASKED TO SIGN IN AGAIN (8 December 2026).
 * What can be checked without a browser: the question that is asked, that only
 * a clear yes counts, where a yes leads, and that it can never lead outside
 * the portal or turn in a circle.
 */

type Init = { method?: string; credentials?: string };
const answer = (ok: boolean, body: unknown) => async () => ({ ok, json: async () => body });

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

beforeEach(() => {
  vi.stubGlobal("sessionStorage", memoryStorage());
  forgetCandidateSession();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("asking RecOS whether the browser is signed in as a candidate", () => {
  it("asks RecOS's own door, with the session cookie, and reads nothing else", async () => {
    const calls: Array<{ url: string; init: Init }> = [];
    const yes = await askCandidateSignedIn(async (url, init) => {
      calls.push({ url, init: init as Init });
      return { ok: true, json: async () => ({ signedIn: true }) };
    });
    expect(yes).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://ats.arbeidmatch.no/api/public/candidate-cv-builder");
    expect(CANDIDATE_SESSION_CHECK_URL).toBe(calls[0].url);
    expect(calls[0].init.method).toBe("GET");
    expect(calls[0].init.credentials).toBe("include");
  });

  it("takes anything but a clear yes as a no", async () => {
    expect(await askCandidateSignedIn(answer(false, { signedIn: false }))).toBe(false);
    expect(await askCandidateSignedIn(answer(false, { signedIn: true }))).toBe(false);
    expect(await askCandidateSignedIn(answer(true, { signedIn: "true" }))).toBe(false);
    expect(await askCandidateSignedIn(answer(true, {}))).toBe(false);
    expect(await askCandidateSignedIn(answer(true, null))).toBe(false);
    expect(
      await askCandidateSignedIn(async () => {
        throw new Error("offline");
      }),
    ).toBe(false);
    expect(await askCandidateSignedIn(async () => ({ ok: true, json: async () => Promise.reject(new Error("not json")) }))).toBe(false);
  });

  it("asks once for all the Apply buttons of a page, and keeps a yes for the tab", async () => {
    const fetcher = vi.fn(answer(true, { signedIn: true }));
    const [a, b] = await Promise.all([candidateSignedIn(fetcher, 1000), candidateSignedIn(fetcher, 1000)]);
    expect([a, b]).toEqual([true, true]);
    expect(await candidateSignedIn(fetcher, 5 * 60 * 1000)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("asks again a minute after a no, never before", async () => {
    const fetcher = vi.fn(answer(false, { signedIn: false }));
    expect(await candidateSignedIn(fetcher, 1000)).toBe(false);
    expect(await candidateSignedIn(fetcher, 30_000)).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await candidateSignedIn(fetcher, 62_000)).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("gives a no when RecOS has not answered in time, so Apply never hangs", async () => {
    vi.useFakeTimers();
    try {
      const slow = new Promise<boolean>(() => {});
      const waited = within(slow, 1200);
      await vi.advanceTimersByTimeAsync(1200);
      expect(await waited).toBe(false);
      expect(await within(Promise.resolve(true), 1200)).toBe(true);
      expect(await within(Promise.reject(new Error("x")), 1200)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("where a signed-in candidate goes", () => {
  const login = "https://www.arbeidmatch.no/candidate-login?next=%2Fcandidate%2Fapply%2Fmurer-oslo&consent=1&source=job%3Amurer-oslo";

  it("is the job's apply page in the portal", () => {
    expect(directApplyHref(login)).toBe("https://ats.arbeidmatch.no/candidate/apply/murer-oslo");
    expect(portalHrefFromLogin("/candidate-login?next=%2Fcandidate%2Fdashboard")).toBe("https://ats.arbeidmatch.no/candidate/dashboard");
  });

  it("is never a page outside the portal, and for Apply never anything but an apply page", () => {
    expect(directApplyHref("https://www.arbeidmatch.no/candidate-login")).toBeNull();
    expect(directApplyHref("https://www.arbeidmatch.no/candidate-login?next=%2F%2Fevil.example%2Fcandidate%2Fapply%2Fx")).toBeNull();
    expect(directApplyHref("https://www.arbeidmatch.no/candidate-login?next=https%3A%2F%2Fevil.example%2F")).toBeNull();
    expect(directApplyHref("https://www.arbeidmatch.no/candidate-login?next=%2Fsettings")).toBeNull();
    expect(directApplyHref("https://www.arbeidmatch.no/candidate-login?next=%2Fcandidate%2Fdashboard")).toBeNull();
  });
});

describe("the sign-in page sends a signed-in person on", () => {
  const params = (q: string) => new URLSearchParams(q);

  it("to the page of the portal the link was leading to", () => {
    expect(signInForwardHref(params("next=%2Fcandidate%2Fapply%2Fmurer-oslo%3Flang%3Dno&consent=1"))).toBe("https://ats.arbeidmatch.no/candidate/apply/murer-oslo?lang=no");
  });

  it("never without a destination, with a profile being finished, or after RecOS sent the person here", () => {
    expect(signInForwardHref(params(""))).toBeNull();
    expect(signInForwardHref(params("next=%2F%2Fevil.example"))).toBeNull();
    expect(signInForwardHref(params("next=%2Fcandidate%2Fapply%2Fx&gate=abc"))).toBeNull();
    expect(signInForwardHref(params("next=%2Fcandidate%2Fapply%2Fx&error=token_expired"))).toBeNull();
  });

  it("at most once in half a minute, and not at all without storage to remember it", () => {
    expect(mayForwardNow(1_000)).toBe(true);
    expect(mayForwardNow(20_000)).toBe(false);
    expect(mayForwardNow(40_000)).toBe(true);
    vi.stubGlobal("sessionStorage", undefined);
    expect(mayForwardNow(100_000)).toBe(false);
  });

  it("is wired into the sign-in screen, behind RecOS's yes", () => {
    const screen = readFileSync("src/components/candidate-login/CandidateLoginScreen.tsx", "utf8");
    expect(screen).toContain("signInForwardHref(p)");
    expect(screen).toMatch(/askCandidateSignedIn\(\)\.then\(\(yes\) => \{\s*if \(yes && !left && mayForwardNow\(\)\) window\.location\.replace\(onward\);/);
  });
});
