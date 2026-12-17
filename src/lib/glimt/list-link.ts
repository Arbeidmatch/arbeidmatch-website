import { useSyncExternalStore } from "react";

/**
 * ORDER 955: the one small store that links the job list to Glimt.
 *
 * The list (JobFilters) stays the owner of the choices: it publishes here, on
 * every change of its view, whether any choice or search is active, the id of
 * every job the choices leave (in the chosen order, before paging), the choices
 * as chips and the two ways to undo them, both through the list's own `go`.
 * Glimt only reads. Nothing here asks the server for anything.
 */
export type ListChip = {
  key: string;
  /** The label the list itself shows for the choice. */
  label: string;
  /** Removes this one choice in the list (the address changes as when it is removed there). */
  remove: () => void;
};

export type ListLink = {
  /** Whether any choice or search is chosen in the list. */
  active: boolean;
  /** Every job the choices leave, in the list's order. */
  ids: string[];
  chips: ListChip[];
  /** Clears every choice and the search in the list. */
  clear: () => void;
};

const INACTIVE: ListLink = { active: false, ids: [], chips: [], clear: () => undefined };

let current: ListLink = INACTIVE;
const listeners = new Set<() => void>();

export function publishListLink(next: ListLink): void {
  current = next;
  for (const l of [...listeners]) l();
}

export function resetListLink(): void {
  publishListLink(INACTIVE);
}

export function getListLink(): ListLink {
  return current;
}

export function subscribeListLink(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useListLink(): ListLink {
  return useSyncExternalStore(subscribeListLink, getListLink, () => INACTIVE);
}

/**
 * The feed's base: with a choice active, the jobs the list names, in the list's
 * order. A named id the feed does not have (a closed advert on a stale index) is
 * skipped; a job the feed has and the list does not name is left out. With no
 * choice active it is the jobs as they came.
 */
export function narrowToListIds<T extends { id: string }>(jobs: readonly T[], link: Pick<ListLink, "active" | "ids">): T[] {
  if (!link.active) return jobs as T[];
  const byId = new Map(jobs.map((j) => [j.id, j] as const));
  const out: T[] = [];
  for (const id of link.ids) {
    const j = byId.get(id);
    if (j) {
      out.push(j);
      byId.delete(id);
    }
  }
  return out;
}

/** Up to three list chips are shown as they are; more than three show the first two and "+N more". */
export function listChipsShown(chips: readonly ListChip[]): { shown: ListChip[]; more: number } {
  return chips.length > 3 ? { shown: chips.slice(0, 2), more: chips.length - 2 } : { shown: [...chips], more: 0 };
}
