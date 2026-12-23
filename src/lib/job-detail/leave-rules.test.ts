import { describe, expect, it } from "vitest";
import { LEAVE_EVERY_MS, LEAVE_MIN_MS, isFastScrollUp, isTopExit, mayShowLeave, storedTime } from "./leave-rules";

const base = { now: 1_000_000_000, pageOpenedAt: 1_000_000_000 - LEAVE_MIN_MS, lastShownAt: null, subscribed: false, popupOpen: false };

describe("leave prompt rules (ORDER 1285, DO 12)", () => {
  it("shows after 15 seconds to a visitor who never saw it", () => {
    expect(mayShowLeave(base)).toBe(true);
  });

  it("never in the first 15 seconds", () => {
    expect(mayShowLeave({ ...base, pageOpenedAt: base.now - LEAVE_MIN_MS + 1 })).toBe(false);
  });

  it("once per 30 days", () => {
    expect(mayShowLeave({ ...base, lastShownAt: base.now - LEAVE_EVERY_MS + 60_000 })).toBe(false);
    expect(mayShowLeave({ ...base, lastShownAt: base.now - LEAVE_EVERY_MS })).toBe(true);
  });

  it("never to a subscriber", () => {
    expect(mayShowLeave({ ...base, subscribed: true })).toBe(false);
  });

  it("never over another popup", () => {
    expect(mayShowLeave({ ...base, popupOpen: true })).toBe(false);
  });

  it("reads a stored time and ignores rubbish", () => {
    expect(storedTime("1700000000000")).toBe(1700000000000);
    expect(storedTime(null)).toBeNull();
    expect(storedTime("x")).toBeNull();
    expect(storedTime("0")).toBeNull();
  });

  it("knows a pointer leaving through the top edge from one moving inside the page", () => {
    expect(isTopExit({ clientY: 0, relatedTarget: null })).toBe(true);
    expect(isTopExit({ clientY: -3, relatedTarget: null })).toBe(true);
    expect(isTopExit({ clientY: 0, relatedTarget: {} })).toBe(false);
    expect(isTopExit({ clientY: 200, relatedTarget: null })).toBe(false);
  });

  it("knows a fast scroll back toward the top from a slow one", () => {
    expect(isFastScrollUp([{ y: 1500, t: 0 }, { y: 900, t: 150 }, { y: 400, t: 300 }], 1800)).toBe(true);
    expect(isFastScrollUp([{ y: 1500, t: 0 }, { y: 1300, t: 1000 }, { y: 400, t: 3000 }], 1800)).toBe(false);
    expect(isFastScrollUp([{ y: 500, t: 0 }, { y: 0, t: 100 }], 500)).toBe(false);
  });
});
