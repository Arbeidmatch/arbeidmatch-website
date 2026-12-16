import { describe, expect, it } from "vitest";

import { createHintController, HINT_DAY_KEY, HINT_IDLE_MS, HINT_STEP_MS, hintShownToday, hintSteps, localDay, type HintTarget } from "@/lib/glimt/tap-hints";

/** A clock and a timer queue the test moves by hand. */
function rig(opts: { day?: string; canStart?: () => boolean; recommend?: boolean } = {}) {
  let now = new Date(2026, 11, 16, 10, 0, 0);
  let seq = 0;
  const queue = new Map<number, { at: number; fn: () => void }>();
  const data = new Map<string, string>();
  if (opts.day) data.set(HINT_DAY_KEY, opts.day);
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  let t = 0;
  const steps: Array<HintTarget | null> = [];
  let ended = 0;
  const ctl = createHintController({
    store,
    now: () => now,
    timers: {
      set: (fn, ms) => {
        const id = ++seq;
        queue.set(id, { at: t + ms, fn });
        return id;
      },
      clear: (id) => void queue.delete(id as number),
    },
    steps: () => hintSteps(opts.recommend ?? false),
    canStart: opts.canStart ?? (() => true),
    onStep: (x) => void steps.push(x),
    onEnd: () => void (ended += 1),
  });
  const advance = (ms: number) => {
    const to = t + ms;
    for (;;) {
      const next = [...queue.entries()].filter(([, v]) => v.at <= to).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      queue.delete(next[0]);
      t = next[1].at;
      next[1].fn();
    }
    t = to;
  };
  return { ctl, advance, steps, data, ended: () => ended, setNow: (d: Date) => void (now = d) };
}

describe("the tap hint steps (ORDER 958)", () => {
  it("are five with Recommend me, in the order category, role, city, Recommend me, Details", () => {
    expect(hintSteps(true)).toEqual(["category", "role", "city", "recommend", "details"]);
  });
  it("are four without it", () => {
    expect(hintSteps(false)).toEqual(["category", "role", "city", "details"]);
  });
});

describe("the once-a-day pass (ORDER 958)", () => {
  it("first open starts a pass after 4 s of stillness and runs the steps 3.2 s apart, one at a time", () => {
    const r = rig();
    r.ctl.arm();
    r.advance(HINT_IDLE_MS - 1);
    expect(r.steps).toEqual([]);
    r.advance(1);
    expect(r.steps).toEqual(["category"]);
    r.advance(HINT_STEP_MS);
    expect(r.steps).toEqual(["category", "role"]);
    r.advance(HINT_STEP_MS * 3);
    expect(r.steps).toEqual(["category", "role", "city", "details", null]);
    expect(r.ended()).toBe(1);
    expect(r.data.get(HINT_DAY_KEY)).toBe(localDay(new Date(2026, 11, 16)));
  });

  it("a touch before 4 s delays the start by another 4 s", () => {
    const r = rig();
    r.ctl.arm();
    r.advance(3000);
    r.ctl.activity();
    r.advance(HINT_IDLE_MS - 1);
    expect(r.steps).toEqual([]);
    r.advance(1);
    expect(r.steps).toEqual(["category"]);
  });

  it("a touch during the pass ends it at once, and nothing starts again", () => {
    const r = rig();
    r.ctl.arm();
    r.advance(HINT_IDLE_MS + 100);
    r.ctl.activity();
    expect(r.steps).toEqual(["category", null]);
    expect(r.ended()).toBe(1);
    r.advance(60000);
    r.ctl.arm();
    r.advance(60000);
    expect(r.steps).toEqual(["category", null]);
  });

  it("the same day starts no pass and the bottom line may show at once", () => {
    const r = rig({ day: localDay(new Date(2026, 11, 16)) });
    r.ctl.arm();
    expect(r.ended()).toBe(1);
    r.advance(60000);
    expect(r.steps).toEqual([]);
  });

  it("the next day starts one again", () => {
    const r = rig({ day: localDay(new Date(2026, 11, 15)) });
    r.ctl.arm();
    r.advance(HINT_IDLE_MS);
    expect(r.steps).toEqual(["category"]);
    expect(hintShownToday({ getItem: (k) => r.data.get(k) ?? null, setItem: () => undefined }, new Date(2026, 11, 16, 23, 59))).toBe(true);
    expect(hintShownToday({ getItem: (k) => r.data.get(k) ?? null, setItem: () => undefined }, new Date(2026, 11, 17, 0, 1))).toBe(false);
  });

  it("waits while something is open over the feed instead of tapping behind it", () => {
    let open = true;
    const r = rig({ canStart: () => !open });
    r.ctl.arm();
    r.advance(HINT_IDLE_MS * 3);
    expect(r.steps).toEqual([]);
    open = false;
    r.advance(HINT_IDLE_MS);
    expect(r.steps).toEqual(["category"]);
  });

  it("a hidden tab stops the pass and counts it as shown; a tab hidden before the start keeps waiting", () => {
    const r = rig();
    r.ctl.arm();
    r.advance(1000);
    r.ctl.cancel();
    r.advance(60000);
    expect(r.steps).toEqual([]);
    expect(r.ended()).toBe(0);
    r.ctl.arm();
    r.advance(HINT_IDLE_MS + 10);
    expect(r.steps).toEqual(["category"]);
    r.ctl.cancel();
    expect(r.steps).toEqual(["category", null]);
    expect(r.ended()).toBe(1);
  });

  it("swiping to another job ends the wait for the day", () => {
    const r = rig();
    r.ctl.arm();
    r.ctl.dismiss();
    r.advance(60000);
    expect(r.steps).toEqual([]);
    expect(r.ended()).toBe(1);
    expect(r.data.get(HINT_DAY_KEY)).toBe("2026-12-16");
  });
});
