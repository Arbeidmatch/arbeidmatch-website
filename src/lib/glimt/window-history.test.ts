import { describe, expect, it, vi } from "vitest";
import { createWindowHistory } from "./window-history";

function fake() {
  const pushes: unknown[] = [];
  const h = { state: { __NA: true } as unknown, pushState: vi.fn((s: unknown) => (pushes.push(s), (h.state = s))), go: vi.fn() };
  return { h, pushes };
}

describe("window history (ORDER 952)", () => {
  it("opening a window adds one step and keeps the router state", () => {
    const { h, pushes } = fake();
    const w = createWindowHistory(h, vi.fn());
    w.sync(["details"]);
    expect(h.pushState).toHaveBeenCalledTimes(1);
    expect(pushes[0]).toMatchObject({ __NA: true, glimtWindow: 1 });
    w.sync(["details"]);
    expect(h.pushState).toHaveBeenCalledTimes(1);
  });

  it("Back closes only the top window", () => {
    const { h } = fake();
    const close = vi.fn();
    const w = createWindowHistory(h, close);
    w.sync(["filters"]);
    w.sync(["filters", "picker"]);
    expect(h.pushState).toHaveBeenCalledTimes(2);
    w.popstate();
    expect(close).toHaveBeenCalledWith("picker");
    w.sync(["filters"]);
    expect(h.go).not.toHaveBeenCalled();
    w.popstate();
    expect(close).toHaveBeenLastCalledWith("filters");
    expect(close).toHaveBeenCalledTimes(2);
    expect(w.depth()).toBe(0);
  });

  it("closing with its own control goes back one step and that popstate closes nothing", () => {
    const { h } = fake();
    const close = vi.fn();
    const w = createWindowHistory(h, close);
    w.sync(["details"]);
    w.sync([]);
    expect(h.go).toHaveBeenCalledWith(-1);
    w.popstate();
    expect(close).not.toHaveBeenCalled();
    // A later Back with nothing open is the browser's own.
    w.popstate();
    expect(close).not.toHaveBeenCalled();
  });

  it("one window swapped for another keeps its step", () => {
    const { h } = fake();
    const w = createWindowHistory(h, vi.fn());
    w.sync(["filters"]);
    w.sync(["picker"]);
    expect(h.pushState).toHaveBeenCalledTimes(1);
    expect(h.go).not.toHaveBeenCalled();
    expect(w.depth()).toBe(1);
  });

  it("two windows closed at once go back two steps in one move", () => {
    const { h } = fake();
    const w = createWindowHistory(h, vi.fn());
    w.sync(["details"]);
    w.sync(["details", "save"]);
    w.sync([]);
    expect(h.go).toHaveBeenCalledWith(-2);
  });
});
