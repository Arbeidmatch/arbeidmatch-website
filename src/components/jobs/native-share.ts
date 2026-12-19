"use client";

import { useSyncExternalStore } from "react";

/**
 * A phone or a tablet: the pointer is a finger. His report, 9 December 2026:
 * Share on a phone must bring up the phone's own share sheet, with the apps
 * the person has, and Messenger did nothing on a computer. A computer keeps
 * our own window, since its system sheet offers little.
 */
export function isTouchDevice(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

const noSubscription = () => () => {};

/** True on a phone, after the page is in the browser; false on the server and on a computer. */
export function useTouchDevice(): boolean {
  return useSyncExternalStore(noSubscription, isTouchDevice, () => false);
}

/**
 * Open the phone's own share sheet. "shared" when the person sent it,
 * "dismissed" when they closed the sheet, "unavailable" when this browser has
 * none (a computer, or a browser inside another app): the caller then opens
 * our own window.
 */
export async function shareNatively(data: { title: string; url: string; text?: string }): Promise<"shared" | "dismissed" | "unavailable"> {
  if (!isTouchDevice() || typeof navigator === "undefined" || typeof navigator.share !== "function") return "unavailable";
  try {
    await navigator.share({ title: data.title, text: data.text ?? data.title, url: data.url });
    return "shared";
  } catch (err) {
    return err instanceof DOMException && err.name === "AbortError" ? "dismissed" : "unavailable";
  }
}
