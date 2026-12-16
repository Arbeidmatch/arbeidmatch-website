import { describe, expect, it } from "vitest";

import { sideSwipe, sideSwipeHandlers } from "@/components/glimt/GlimtFeed";

const at = (x: number, y: number) => [{ clientX: x, clientY: y }];
const ev = (x: number, y: number) => ({ touches: at(x, y), changedTouches: at(x, y) });
const lifted = (x: number, y: number) => ({ touches: [], changedTouches: at(x, y) });

/** A finger from (x0, y0) to (x1, y1) in steps, as the browser reports it. */
function drag(h: ReturnType<typeof sideSwipeHandlers>, x0: number, y0: number, x1: number, y1: number, end: "lift" | "cancel" = "lift") {
  h.onTouchStart(ev(x0, y0));
  for (let i = 1; i <= 8; i++) h.onTouchMove(ev(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8));
  if (end === "lift") h.onTouchEnd(lifted(x1, y1));
  else h.onTouchCancel();
}

describe("ORDER 957: the side swipe decision", () => {
  it("80 sideways by 10 down is a side swipe", () => {
    expect(sideSwipe({ x: 100, y: 400 }, { x: 180, y: 410 })).toBe("details");
    expect(sideSwipe({ x: 300, y: 400 }, { x: 220, y: 410 })).toBe("save");
  });

  it("80 sideways by 70 down is not", () => {
    expect(sideSwipe({ x: 100, y: 400 }, { x: 180, y: 470 })).toBeNull();
  });

  it("40 sideways is too short", () => {
    expect(sideSwipe({ x: 100, y: 400 }, { x: 140, y: 400 })).toBeNull();
  });

  it("a start at x = 10 is the browser's back swipe and is ignored", () => {
    expect(sideSwipe({ x: 10, y: 400 }, { x: 200, y: 400 })).toBeNull();
  });
});

describe("ORDER 957: the side swipe handlers", () => {
  it("a swipe to the right opens Details", () => {
    const seen: string[] = [];
    drag(sideSwipeHandlers((s) => seen.push(s)), 100, 500, 260, 510);
    expect(seen).toEqual(["details"]);
  });

  it("a swipe to the left saves", () => {
    const seen: string[] = [];
    drag(sideSwipeHandlers((s) => seen.push(s)), 340, 500, 180, 490);
    expect(seen).toEqual(["save"]);
  });

  it("a vertical swipe does neither", () => {
    const seen: string[] = [];
    const h = sideSwipeHandlers((s) => seen.push(s));
    drag(h, 200, 650, 200, 250);
    drag(h, 200, 250, 210, 650);
    expect(seen).toEqual([]);
  });

  it("a gesture that started vertical stays the scroll, even if it ends sideways", () => {
    const seen: string[] = [];
    const h = sideSwipeHandlers((s) => seen.push(s));
    h.onTouchStart(ev(200, 500));
    h.onTouchMove(ev(200, 480));
    h.onTouchMove(ev(320, 470));
    h.onTouchEnd(lifted(320, 470));
    expect(seen).toEqual([]);
  });

  it("a cancelled gesture that moved 80 sideways still counts", () => {
    const seen: string[] = [];
    drag(sideSwipeHandlers((s) => seen.push(s)), 100, 500, 180, 505, "cancel");
    expect(seen).toEqual(["details"]);
  });

  it("a swipe from the left edge does nothing", () => {
    const seen: string[] = [];
    drag(sideSwipeHandlers((s) => seen.push(s)), 10, 500, 200, 500);
    expect(seen).toEqual([]);
  });

  it("a two-finger touch is not a swipe", () => {
    const seen: string[] = [];
    const h = sideSwipeHandlers((s) => seen.push(s));
    h.onTouchStart({ touches: [...at(100, 500), ...at(200, 500)], changedTouches: at(200, 500) });
    h.onTouchMove(ev(260, 500));
    h.onTouchEnd(lifted(260, 500));
    expect(seen).toEqual([]);
  });
});
