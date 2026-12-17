import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { BUMP_FRAMES, GONE_EASING, MOVE_MS, TURN_EASING, TURN_MS, decideSave, goneFrames, turnFrames, type SaveContext } from "@/lib/glimt/save-move";

const base: SaveContext = { savable: true, onFeed: true, jobsOnScreen: 1, index: 2, screens: 6, moving: false };
const feedSource = readFileSync(path.resolve(process.cwd(), "src/components/glimt/GlimtFeed.tsx"), "utf8");

describe("the movement of a saved job in Glimt (ORDER 960)", () => {
  it("a save on screen i of n moves the feed to i + 1", () => {
    for (let i = 0; i < 5; i += 1) expect(decideSave({ ...base, index: i })).toBe("move");
  });

  it("on the last screen there is no page to turn: only the button's own bump and gold", () => {
    expect(decideSave({ ...base, index: 5 })).toBe("flash");
  });

  it("inside Details, and on a screen of several jobs, only the button's own bump and gold play", () => {
    expect(decideSave({ ...base, onFeed: false })).toBe("flash");
    expect(decideSave({ ...base, jobsOnScreen: 4 })).toBe("flash");
  });

  it("a job that is already saved, or a press while the movement runs, does nothing", () => {
    expect(decideSave({ ...base, savable: false })).toBe("none");
    expect(decideSave({ ...base, moving: true })).toBe("none");
  });

  it("the job shrinks into the button as the board draws it: .3 by .8 at half way, then a point, 700 ms", () => {
    const f = goneFrames(844);
    expect(f.map((x) => x.transform)).toEqual(["translateY(844px) scale(1,1)", "translateY(844px) scale(.3,.8)", "translateY(844px) scale(.02,.02)"]);
    expect(f[1].offset).toBe(0.5);
    expect(f[2].opacity).toBe(0.15);
    expect(MOVE_MS).toBe(700);
    expect(GONE_EASING).toBe("cubic-bezier(.5,0,.85,.45)");
  });

  it("the next screen turns in from -86 degrees hinged on its left edge, 600 ms, from 35 percent", () => {
    const f = turnFrames();
    expect(f[0]).toEqual({ transform: "perspective(1600px) rotateY(-86deg)", opacity: 0.35 });
    expect(f[1].opacity).toBe(1);
    expect(TURN_MS).toBe(600);
    expect(TURN_EASING).toBe("cubic-bezier(.2,.75,.25,1)");
  });

  it("nothing is animated but transform and opacity", () => {
    for (const fr of [...goneFrames(800), ...turnFrames(), ...BUMP_FRAMES]) {
      expect(Object.keys(fr).filter((k) => !["transform", "opacity", "offset"].includes(k))).toEqual([]);
    }
  });

  it("the save is stored before the movement, and a movement ignores presses, swipes, arrows and scroll", () => {
    // ORDER 959: Save is saveJob for every job; the visit set or the profile is written before the movement.
    const keep = feedSource.slice(feedSource.indexOf("const saveJob = "));
    const stored = keep.indexOf('setVisitSaved(j.advert ? "advert" : "own", j.id, true)');
    expect(stored).toBeGreaterThan(-1);
    expect(stored).toBeLessThan(keep.indexOf("savedMove(from)"));
    expect(keep.indexOf("sendProfileSaves([j.id])")).toBeLessThan(keep.indexOf("savedMove(from)"));
    expect(keep.slice(0, 200)).toContain("movingRef.current");
    expect(feedSource).toContain("if (!el || movingRef.current) return;");
    expect(feedSource).toContain("if (!el || lock > 0 || movingRef.current) return;");
    expect(feedSource).toContain('el.style.pointerEvents = "none"');
  });

  it("with reduced motion the feed goes to the next screen directly, with no animation", () => {
    const body = feedSource.slice(feedSource.indexOf("const savedMove = "), feedSource.indexOf("const toTop"));
    const reduced = body.slice(body.indexOf("if (reduced) {"), body.indexOf("const slide = "));
    expect(reduced).toContain("settle(to)");
    expect(reduced).not.toContain("animate");
  });
});
