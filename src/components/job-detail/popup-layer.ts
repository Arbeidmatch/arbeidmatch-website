"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * ORDER 1285, DO 13, his words of 23 December 2026: "verifica peste tot sa nu mearga scrollul pe spate daca iese
 * un popup" and "si la celelalte popupuri sa fie blurat in spate".
 *
 * Every popup of the job page (alerts, help chat, leave prompt) is a layer on one stack: the page behind does not
 * scroll on any width until the last layer closes, Escape closes only the top layer, Tab stays inside the top
 * layer, and focus returns to the button that opened it. The blurred backdrop is drawn by each popup itself.
 */

type Layer = { id: string; close: () => void; el: RefObject<HTMLElement | null> };

const stack: Layer[] = [];
const listeners = new Set<() => void>();
let saved: { html: string; body: string; pad: string } | null = null;

function lock(on: boolean) {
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

function changed() {
  lock(stack.length > 0);
  for (const l of listeners) l();
}

/** Whether any job-page popup is open now (the leave prompt never opens over one). */
export function anyPopupOpen(): boolean {
  return stack.length > 0 || Boolean(document.querySelector(".sheet-host.has-sheet, dialog[open]"));
}

export function onPopupsChanged(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (e.key === "Escape") {
      // A combobox list open inside the popup closes first (it stops the event itself).
      if (e.defaultPrevented) return;
      e.preventDefault();
      top.close();
      return;
    }
    if (e.key !== "Tab") return;
    const root = top.el.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (!root.contains(active)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

/**
 * Registers an open popup on the stack while `open` is true. Focus moves into it (the first field or button) and
 * returns to whatever had it before when it closes.
 */
export function usePopupLayer(id: string, open: boolean, close: () => void, el: RefObject<HTMLElement | null>, focusFirst = true) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const layer: Layer = { id, close: () => closeRef.current(), el };
    stack.push(layer);
    changed();
    const t = window.setTimeout(() => {
      if (!focusFirst) return;
      const root = el.current;
      const target = root?.querySelector<HTMLElement>("[data-autofocus]") ?? root?.querySelector<HTMLElement>(FOCUSABLE);
      target?.focus({ preventScroll: true });
    }, 30);
    return () => {
      window.clearTimeout(t);
      const i = stack.indexOf(layer);
      if (i >= 0) stack.splice(i, 1);
      changed();
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [id, open, el, focusFirst]);
}

/** Opens a job-page popup from anywhere on the page (the band, the rail, the leave prompt). */
export const JD_EVENT = { alerts: "jd:alerts", ask: "jd:ask", map: "jd:map" } as const;

export function emit(name: (typeof JD_EVENT)[keyof typeof JD_EVENT], detail?: unknown) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}
