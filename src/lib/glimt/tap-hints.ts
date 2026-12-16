/**
 * ORDER 958: the tap hints of Glimt. After 4 seconds of nothing the finger taps the category, role and
 * city arrows, then Recommend me (a public advert only), then Details, 3.2 seconds each, one at a time,
 * once a day per browser. The rules live here, away from React, so a fake clock and a fake storage can
 * test them.
 */

export type HintTarget = "category" | "role" | "city" | "recommend" | "details";

/** Seconds of doing nothing before the pass starts. */
export const HINT_IDLE_MS = 4000;
/** One step of the pass: the finger moves in, presses, leaves. */
export const HINT_STEP_MS = 3200;
/** The one key Glimt keeps its hint day under. */
export const HINT_DAY_KEY = "am.glimt.hintDay";

/** The steps of a pass for the job in view: Recommend me only where the card has it. */
export function hintSteps(hasRecommend: boolean): HintTarget[] {
  return hasRecommend ? ["category", "role", "city", "recommend", "details"] : ["category", "role", "city", "details"];
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** The local date as yyyy-mm-dd (the day changes at the person's midnight, not at UTC midnight). */
export function localDay(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** True when a pass already started on this device today. A browser that refuses storage counts as "not yet". */
export function hintShownToday(store: Store | null, now: Date): boolean {
  try {
    return store?.getItem(HINT_DAY_KEY) === localDay(now);
  } catch {
    return false;
  }
}

export function markHintShown(store: Store | null, now: Date): void {
  try {
    store?.setItem(HINT_DAY_KEY, localDay(now));
  } catch {
    /* a private window that refuses storage shows the pass again next time; nothing else depends on it */
  }
}

export type HintTimers = {
  set: (fn: () => void, ms: number) => unknown;
  clear: (id: unknown) => void;
};

export type HintController = {
  /** The person touched, pressed, scrolled or typed: restart the wait (or end the pass, once it runs). */
  activity: () => void;
  /** Start waiting 4 seconds (idempotent while waiting or running). */
  arm: () => void;
  /** Stop everything without counting the day (the tab was hidden, Glimt closed). */
  cancel: () => void;
  /** The person already knows how it works (swiped to another job): no pass today, the bottom line may show. */
  dismiss: () => void;
};

/**
 * One pass: wait 4 s of stillness, mark the day, step through `steps` 3.2 s apiece, then end.
 * A touch before the start only delays it; a touch during the pass ends it for the day.
 * `canStart` is asked when the wait is over (a sheet, picker or Details may have opened meanwhile).
 */
export function createHintController(opts: {
  store: Store | null;
  now: () => Date;
  timers: HintTimers;
  steps: () => HintTarget[];
  canStart: () => boolean;
  onStep: (target: HintTarget | null) => void;
  /** The pass is over (it ran out, was cut off, or never was to come): the bottom line may show. */
  onEnd: () => void;
}): HintController {
  let wait: unknown = null;
  let step: unknown = null;
  let running = false;
  let ended = false;

  const stopTimers = () => {
    if (wait != null) opts.timers.clear(wait);
    if (step != null) opts.timers.clear(step);
    wait = null;
    step = null;
  };
  const end = () => {
    stopTimers();
    const wasRunning = running;
    running = false;
    ended = true;
    if (wasRunning) opts.onStep(null);
    opts.onEnd();
  };
  const run = (steps: HintTarget[], i: number) => {
    if (i >= steps.length) return end();
    opts.onStep(steps[i]);
    step = opts.timers.set(() => run(steps, i + 1), HINT_STEP_MS);
  };
  const start = () => {
    wait = null;
    if (!opts.canStart()) {
      // Something is open over the feed: wait another 4 s of stillness rather than tapping behind it.
      wait = opts.timers.set(start, HINT_IDLE_MS);
      return;
    }
    markHintShown(opts.store, opts.now());
    running = true;
    run(opts.steps(), 0);
  };

  return {
    arm() {
      if (ended || running || wait != null) return;
      if (hintShownToday(opts.store, opts.now())) return end();
      wait = opts.timers.set(start, HINT_IDLE_MS);
    },
    activity() {
      if (ended) return;
      if (running) {
        end();
        return;
      }
      // Not started yet: a touch before 4 s only pushes the start back.
      if (wait != null) {
        opts.timers.clear(wait);
        wait = opts.timers.set(start, HINT_IDLE_MS);
      }
    },
    dismiss() {
      if (ended) return;
      markHintShown(opts.store, opts.now());
      end();
    },
    cancel() {
      if (ended) return;
      const wasRunning = running;
      stopTimers();
      running = false;
      if (wasRunning) opts.onStep(null);
      // A pass that had begun counts as shown today, so the bottom line may come back now.
      if (wasRunning) {
        ended = true;
        opts.onEnd();
      }
    },
  };
}
