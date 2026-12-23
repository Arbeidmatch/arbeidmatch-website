/**
 * ORDER 1285, DO 12, his words of 23 December 2026: "daca simte un candidat ca vrea sa inchida situl sau
 * anunturile sa iasa de jos acel popup in care se poate abona la noile joburi".
 *
 * The leave prompt shows once per visitor per 30 days (local storage, no cookie), never to a subscriber, never in
 * the first 15 seconds on the page and never over another popup.
 */

export const LEAVE_SHOWN_KEY = "am-jd-leave-shown";
export const ALERTS_SUBSCRIBED_KEY = "am-jd-alerts-subscribed";
export const LEAVE_MIN_MS = 15_000;
export const LEAVE_EVERY_MS = 30 * 24 * 60 * 60 * 1000;

export type LeaveState = {
  now: number;
  pageOpenedAt: number;
  /** When the prompt was last shown to this visitor, from local storage; null when never. */
  lastShownAt: number | null;
  subscribed: boolean;
  popupOpen: boolean;
};

export function mayShowLeave(s: LeaveState): boolean {
  if (s.subscribed || s.popupOpen) return false;
  if (s.now - s.pageOpenedAt < LEAVE_MIN_MS) return false;
  if (s.lastShownAt !== null && Number.isFinite(s.lastShownAt) && s.now - s.lastShownAt < LEAVE_EVERY_MS) return false;
  return true;
}

/** A stored time, or null when nothing usable is stored. */
export function storedTime(raw: string | null | undefined): number | null {
  const n = Number(raw);
  return raw && Number.isFinite(n) && n > 0 ? n : null;
}

/** Desktop: the pointer leaves the window through its top edge (toward the tabs and the close button). */
export function isTopExit(e: { clientY: number; relatedTarget: unknown }): boolean {
  return e.relatedTarget === null && e.clientY <= 0;
}

export type ScrollSample = { y: number; t: number };

/**
 * Phone: a fast scroll back up toward the top of the page, the gesture before the address bar and the back
 * button: at least 300 px up within 350 ms, ending in the top third of what the visitor had scrolled down to.
 */
export function isFastScrollUp(samples: ScrollSample[], deepest: number): boolean {
  if (samples.length < 2 || deepest < 600) return false;
  const last = samples[samples.length - 1];
  const from = samples.find((s) => last.t - s.t <= 350);
  if (!from) return false;
  const up = from.y - last.y;
  return up >= 300 && last.y <= deepest / 3;
}
