import { describe, expect, it, vi } from "vitest";

import {
  CARRY_FAILED_TEXT,
  PROFILE_NOTE,
  PROFILE_SAVES_URL,
  VISIT_NOTE,
  VISIT_SAVES_KEY,
  carryVisitSaves,
  isVisitSaved,
  markVisitTold,
  readVisitSaves,
  saveStep,
  sendProfileSaves,
  setVisitSaved,
  visitTold,
  type ProfileAnswer,
} from "./visit-saves";

/** One tab's sessionStorage. */
function tab() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}

const A = "11111111-2222-4333-8444-555555555555";
const B = "22222222-2222-4333-8444-555555555555";
const C = "33333333-2222-4333-8444-555555555555";

describe("the jobs saved for the visit (ORDER 959)", () => {
  it("adds, removes and tells whether a job is saved", () => {
    const s = tab();
    expect(isVisitSaved("own", A, s)).toBe(false);
    setVisitSaved("own", A, true, s);
    expect(isVisitSaved("own", A, s)).toBe(true);
    setVisitSaved("own", A, false, s);
    expect(isVisitSaved("own", A, s)).toBe(false);
  });

  it("keeps our own jobs and public adverts apart", () => {
    const s = tab();
    setVisitSaved("own", A, true, s);
    setVisitSaved("advert", "M-1", true, s);
    expect(isVisitSaved("advert", A, s)).toBe(false);
    expect(isVisitSaved("own", "M-1", s)).toBe(false);
    expect(readVisitSaves(s)).toEqual({ own: [A], adverts: ["M-1"], told: false, tries: 0 });
  });

  it("survives a fresh read of sessionStorage (a reload, the job list and back) and keeps each job once", () => {
    const s = tab();
    setVisitSaved("own", A, true, s);
    setVisitSaved("own", A, true, s);
    markVisitTold(s);
    const raw = s.map.get(VISIT_SAVES_KEY)!;
    const again = tab();
    again.setItem(VISIT_SAVES_KEY, raw);
    expect(readVisitSaves(again)).toEqual({ own: [A], adverts: [], told: true, tries: 0 });
    expect(visitTold(again)).toBe(true);
  });

  it("reads a broken or foreign value as nothing saved", () => {
    const s = tab();
    s.setItem(VISIT_SAVES_KEY, "{not json");
    expect(readVisitSaves(s)).toEqual({ own: [], adverts: [], told: false, tries: 0 });
    s.setItem(VISIT_SAVES_KEY, JSON.stringify({ own: [1, null, A], adverts: "x", told: "yes" }));
    expect(readVisitSaves(s)).toEqual({ own: [A], adverts: [], told: false, tries: 0 });
  });
});

describe("what a press on Save does", () => {
  const base = { saved: false, swipe: false, advert: false, signedIn: false, told: false };
  it("a visitor's first save opens the window, every later one shows the message", () => {
    expect(saveStep(base)).toBe("window");
    expect(saveStep({ ...base, told: true })).toBe("note");
    expect(saveStep({ ...base, advert: true })).toBe("window");
  });
  it("a second press takes the job off; a swipe leaves a saved job as it is", () => {
    expect(saveStep({ ...base, saved: true })).toBe("unsave");
    expect(saveStep({ ...base, saved: true, swipe: true })).toBe("none");
  });
  it("a signed-in candidate's own job goes to the profile; his public advert stays for the visit, without the window", () => {
    expect(saveStep({ ...base, signedIn: true })).toBe("profile");
    expect(saveStep({ ...base, signedIn: true, advert: true })).toBe("note");
  });
  it("uses the approved words", () => {
    expect(VISIT_NOTE).toBe("Saved for this visit");
    expect(PROFILE_NOTE).toBe("Saved. Find it in your profile");
    expect(CARRY_FAILED_TEXT).toBe("We could not move your saved jobs. Save them again from the job.");
  });
});

describe("the saved jobs move into the profile", () => {
  it("sends both own jobs in one call when signed in, and empties the set of them", async () => {
    const s = tab();
    setVisitSaved("own", A, true, s);
    setVisitSaved("own", B, true, s);
    setVisitSaved("advert", "M-1", true, s);
    const send = vi.fn(async (ids: string[]): Promise<ProfileAnswer> => ({ saved: ids, closed: [] }));
    expect(await carryVisitSaves({ signedIn: async () => true, send, storage: s })).toBe("moved");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith([A, B]);
    expect(readVisitSaves(s).own).toEqual([]);
    // A public advert cannot be on a profile: it stays saved for the visit.
    expect(readVisitSaves(s).adverts).toEqual(["M-1"]);
    // Nothing is sent a second time.
    expect(await carryVisitSaves({ signedIn: async () => true, send, storage: s })).toBe("nothing");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("sends at most 50 ids in one call and tells which were written", async () => {
    const s = tab();
    const many = Array.from({ length: 60 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    for (const id of many) setVisitSaved("own", id, true, s);
    const send = vi.fn(async (ids: string[]): Promise<ProfileAnswer> => ({ saved: ids.slice(1), closed: ids.slice(0, 1) }));
    const onMoved = vi.fn();
    expect(await carryVisitSaves({ signedIn: async () => true, send, storage: s, onMoved })).toBe("moved");
    expect(send.mock.calls[0][0]).toHaveLength(50);
    expect(onMoved).toHaveBeenCalledWith(many.slice(1, 50));
    expect(readVisitSaves(s).own).toEqual(many.slice(50));
  });

  it("sends nothing while the browser is not signed in", async () => {
    const s = tab();
    setVisitSaved("own", A, true, s);
    const send = vi.fn();
    expect(await carryVisitSaves({ signedIn: async () => false, send, storage: s })).toBe("not-signed-in");
    expect(send).not.toHaveBeenCalled();
    expect(readVisitSaves(s).own).toEqual([A]);
  });

  it("skips a job closed by then, and it leaves the set", async () => {
    const s = tab();
    setVisitSaved("own", A, true, s);
    setVisitSaved("own", C, true, s);
    const send = async (): Promise<ProfileAnswer> => ({ saved: [A], closed: [C] });
    expect(await carryVisitSaves({ signedIn: async () => true, send, storage: s })).toBe("moved");
    expect(readVisitSaves(s).own).toEqual([]);
  });

  it("a failing route leaves the set, is tried again, and the second failure is told and logged", async () => {
    const s = tab();
    setVisitSaved("own", A, true, s);
    setVisitSaved("own", B, true, s);
    const log = vi.fn();
    const failing = async (): Promise<ProfileAnswer> => null;
    expect(await carryVisitSaves({ signedIn: async () => true, send: failing, storage: s, log })).toBe("retry");
    expect(readVisitSaves(s).own).toEqual([A, B]);
    expect(log).not.toHaveBeenCalled();
    expect(await carryVisitSaves({ signedIn: async () => true, send: failing, storage: s, log })).toBe("failed");
    expect(readVisitSaves(s).own).toEqual([A, B]);
    expect(log).toHaveBeenCalledTimes(1);
    // The next page tries again, and a success clears the count.
    const ok = async (ids: string[]): Promise<ProfileAnswer> => ({ saved: ids, closed: [] });
    expect(await carryVisitSaves({ signedIn: async () => true, send: ok, storage: s, log })).toBe("moved");
    expect(readVisitSaves(s)).toMatchObject({ own: [], tries: 0 });
  });

  it("a second candidate signing in later in the same tab never receives the first one's jobs", async () => {
    const s = tab();
    setVisitSaved("own", A, true, s);
    const first = vi.fn(async (ids: string[]): Promise<ProfileAnswer> => ({ saved: ids, closed: [] }));
    await carryVisitSaves({ signedIn: async () => true, send: first, storage: s });
    const second = vi.fn(async (ids: string[]): Promise<ProfileAnswer> => ({ saved: ids, closed: [] }));
    expect(await carryVisitSaves({ signedIn: async () => true, send: second, storage: s })).toBe("nothing");
    expect(second).not.toHaveBeenCalled();
    // Another tab starts with nothing at all.
    expect(readVisitSaves(tab()).own).toEqual([]);
  });

  it("calls RecOS's saved-job route with the candidate's own session, and nothing but the job ids", async () => {
    const fetcher = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true, json: async () => ({ ok: true, saved: [A], closed: [] }) }));
    expect(await sendProfileSaves([A], true, fetcher)).toEqual({ saved: [A], closed: [] });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(PROFILE_SAVES_URL);
    expect(url).toBe("https://ats.arbeidmatch.no/api/public/jobs/save");
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
    expect(JSON.parse(String(init.body))).toEqual({ jobIds: [A] });
    await sendProfileSaves([A], false, fetcher);
    expect(fetcher.mock.calls[1][1]).toMatchObject({ method: "DELETE" });
  });

  it("a refused or unreachable route is a failure, never a success", async () => {
    expect(await sendProfileSaves([A], true, async () => ({ ok: false, json: async () => ({}) }))).toBeNull();
    expect(
      await sendProfileSaves([A], true, async () => {
        throw new Error("offline");
      }),
    ).toBeNull();
  });
});
