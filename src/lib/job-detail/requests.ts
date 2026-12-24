/**
 * ORDER 1308: the request guards of the job page.
 *
 * CP-6: View more and See on the map share one load per visit; a second press while the first is on its way
 * gets the same promise, so the advert is fetched and counted once.
 * CP-7: Check if I fit sends a request on every answer; only the reply to the newest request is taken.
 */

/** Wraps a loader so concurrent calls share the one in flight; a call after it settles starts a new one. */
export function singleFlight<T>(run: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (pending) return pending;
    const p = run().finally(() => {
      if (pending === p) pending = null;
    });
    pending = p;
    return p;
  };
}

/** Tags requests in order; a reply is current only when no newer request was started after it. */
export function latestOnly() {
  let seq = 0;
  return {
    next: () => ++seq,
    isLatest: (tag: number) => tag === seq,
  };
}
