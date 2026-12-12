/**
 * ORDER 952: the phone's Back closes the window Glimt has open over the feed instead of
 * leaving the page. Every open window is one step in the browser's history; the address
 * is never touched. Closing a window with its own control goes back that one step itself,
 * so no dead step is left and Back never has to be pressed twice.
 */
export type HistoryLike = {
  state: unknown;
  pushState(state: unknown, title: string): void;
  go(delta: number): void;
};

export function createWindowHistory(history: HistoryLike, close: (id: string) => void) {
  // The windows that own a step, first opened first. Its length is the steps this controller added.
  let order: string[] = [];
  // Steps we took back ourselves: their popstate is not the visitor's Back.
  let ignore = 0;

  const marker = () => ({ ...(history.state && typeof history.state === "object" ? (history.state as object) : {}), glimtWindow: order.length });

  return {
    /** Called with the windows that are open now; adds or removes steps to match. */
    sync(open: string[]) {
      const kept = order.filter((id) => open.includes(id));
      const added = open.filter((id) => !order.includes(id));
      const delta = added.length - (order.length - kept.length);
      order = [...kept, ...added];
      // One window swapped for another (Filters, then a picker) keeps its step.
      for (let i = 0; i < delta; i += 1) history.pushState(marker(), "");
      if (delta < 0) {
        ignore += 1;
        history.go(delta);
      }
    },
    /** The browser's popstate: Back closes the window opened last, and nothing else. */
    popstate() {
      if (ignore > 0) {
        ignore -= 1;
        return;
      }
      const top = order[order.length - 1];
      if (!top) return;
      order = order.slice(0, -1);
      close(top);
    },
    depth: () => order.length,
  };
}
