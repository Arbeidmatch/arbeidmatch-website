"use client";

import { useSyncExternalStore } from "react";

import type { AgencyLang } from "@/lib/ai-agencies/launch";

/**
 * ORDER 1310: the NO/EN switch the front page carries in the shared header.
 * It changes the top of the front page and, with it, which launch message the
 * assistants open with (the owner, 23 December 2026: "promptul sa fie in
 * functie de selectorul limbii"). Held in memory only: no cookie, nothing in
 * the browser's storage, so a reload opens in Norwegian again.
 */

let current: AgencyLang = "no";
const listeners = new Set<() => void>();

export function setHomeLang(next: AgencyLang) {
  if (next === current) return;
  current = next;
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useHomeLang(): AgencyLang {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => "no",
  );
}
