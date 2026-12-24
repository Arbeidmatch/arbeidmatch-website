/**
 * ORDER 1308 (CP-5), his words of 23 December 2026: "verifica peste tot sa nu mearga scrollul pe spate daca iese
 * un popup". One lock for every popup of the site (the job page popups, the sheets, the native dialogs): the page
 * behind does not scroll until the last holder lets go. Both html and body are locked, because the job page sets
 * overflow-x:clip on html and a lock on body alone leaves html scrolling.
 */

let holders = 0;
let saved: { html: string; body: string; pad: string } | null = null;

function apply(on: boolean) {
  const html = document.documentElement;
  const body = document.body;
  if (on && !saved) {
    saved = { html: html.style.overflow, body: body.style.overflow, pad: body.style.paddingRight };
    // The scrollbar's width is kept as padding, so the page does not jump sideways under the popup.
    const bar = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (bar > 0) body.style.paddingRight = `${bar}px`;
  } else if (!on && saved) {
    html.style.overflow = saved.html;
    body.style.overflow = saved.body;
    body.style.paddingRight = saved.pad;
    saved = null;
  }
}

/** Locks the page's scroll and returns the release; releasing twice does nothing. */
export function holdPageScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  holders += 1;
  apply(true);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    holders = Math.max(0, holders - 1);
    if (holders === 0) apply(false);
  };
}
