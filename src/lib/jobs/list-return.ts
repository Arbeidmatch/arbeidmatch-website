/**
 * ORDER 1023: how a job page knows the candidate came from the job list in this
 * visit. The list notes the job it is leaving and the list's own address (filters,
 * sort, view, page) in session storage; the job page's Back crumb reads it. Only
 * the address is kept, nothing about the visitor, and only in the browser.
 */
const KEY = "am-jobs-list-exit";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Only an address on this site's job list can be a list to return to. */
export function isListAddress(url: string): boolean {
  return url === "/jobs" || url.startsWith("/jobs?") || (url.startsWith("/jobs/") && !url.startsWith("/jobs/m/"));
}

export function rememberListExit(store: StorageLike, jobPath: string, listUrl: string): void {
  if (!isListAddress(listUrl)) return;
  try {
    store.setItem(KEY, JSON.stringify({ job: jobPath, list: listUrl }));
  } catch {
    // Storage refused (private mode): the crumb then leads to /jobs.
  }
}

/** The list the candidate left for this job, or null when the page was opened some other way. */
export function listExitFor(store: StorageLike, jobPath: string): string | null {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { job?: unknown; list?: unknown };
    if (v.job !== jobPath || typeof v.list !== "string" || !isListAddress(v.list)) return null;
    return v.list;
  } catch {
    return null;
  }
}

export function forgetListExit(store: StorageLike): void {
  try {
    store.removeItem(KEY);
  } catch {
    // Nothing to forget.
  }
}

/** The path a job link points at: no address, no query, no hash. */
export function jobPathOf(href: string, origin: string): string | null {
  let u: URL;
  try {
    u = new URL(href, origin);
  } catch {
    return null;
  }
  if (u.origin !== origin) return null;
  const p = u.pathname.replace(/\/$/, "");
  return /^\/stilling\/[^/]+$/.test(p) || /^\/jobs\/m\/[^/]+$/.test(p) ? p : null;
}
