/**
 * ORDER 960: the movement of a saved job in Glimt. The job in view shrinks into the Save button that was
 * pressed while the next screen turns in underneath it, like a page of a book (the approved boards
 * glimt-tap-hint-2026-12-10). This file holds what the feed decides and the frames it plays; the feed
 * itself only wires them to the screen.
 */

/** The job going into the button, and the page turning in, as drawn in the boards. */
export const MOVE_MS = 700;
export const TURN_MS = 600;
/** The Save button grows to 1.3 and back, and is gold for half a second, when the job has gone in. */
export const BUMP_MS = 340;
export const GOLD_MS = 500;

export type SaveMove = "move" | "flash" | "none";

export type SaveContext = {
  /** The job is a public advert and not yet kept; anything else saves nothing here. */
  savable: boolean;
  /** Save was pressed on the feed itself, not inside Details. */
  onFeed: boolean;
  /** Jobs on the screen in view: a grid of several is not one page to turn. */
  jobsOnScreen: number;
  /** The screen in view and how many screens the feed has (the end card is not one of them). */
  index: number;
  screens: number;
  /** A movement is already running. */
  moving: boolean;
};

/**
 * What a press (or a swipe to the left) on Save does once the save is stored:
 * "move" plays the movement and ends on the next screen, "flash" is the button's own bump and gold,
 * "none" is nothing at all (the job was already saved, or a movement is running).
 */
export function decideSave(c: SaveContext): SaveMove {
  if (c.moving || !c.savable) return "none";
  if (!c.onFeed || c.jobsOnScreen !== 1 || c.index >= c.screens - 1) return "flash";
  return "move";
}

type Frame = { transform: string; opacity: number; offset?: number };

/**
 * The job shrinking into the button. The slide has been scrolled out of view by the jump to the next
 * screen, so it is brought back by its own height (`h`) and shrinks about the button's centre.
 * First narrower than short (.3 by .8), then to a point and almost gone. Only transform and opacity move, so the
 * movement stays on the compositor and smooth on a slow phone; the job's rounded corners are the fixed
 * GONE_RADIUS (the board animates the radius, which would be paint work on every frame).
 */
export function goneFrames(h: number): Frame[] {
  const at = (s: string) => `translateY(${h}px) scale(${s})`;
  return [
    { transform: at("1,1"), opacity: 1 },
    { transform: at(".3,.8"), opacity: 1, offset: 0.5 },
    { transform: at(".02,.02"), opacity: 0.15 },
  ];
}

/** The next screen swinging in from the right, hinged on its left edge. */
export function turnFrames(): Frame[] {
  return [
    { transform: "perspective(1600px) rotateY(-86deg)", opacity: 0.35 },
    { transform: "perspective(1600px) rotateY(0deg)", opacity: 1 },
  ];
}

export const GONE_RADIUS = "28px";
export const GONE_EASING = "cubic-bezier(.5,0,.85,.45)";
export const TURN_EASING = "cubic-bezier(.2,.75,.25,1)";

export const BUMP_FRAMES = [{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }];
