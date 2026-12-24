import { describe, expect, it } from "vitest";

import { latestOnly, singleFlight } from "./requests";

describe("singleFlight (CP-6)", () => {
  it("gives a second press while the first is on its way the same promise, so the load runs once", async () => {
    let runs = 0;
    let release!: (v: string) => void;
    const load = singleFlight(() => {
      runs += 1;
      return new Promise<string>((r) => (release = r));
    });
    const a = load();
    const b = load();
    expect(b).toBe(a);
    release("advert");
    await expect(a).resolves.toBe("advert");
    expect(runs).toBe(1);
  });

  it("starts a new load after the first one settled, also after a failure", async () => {
    let runs = 0;
    const load = singleFlight(async () => {
      runs += 1;
      if (runs === 1) throw new Error("offline");
      return runs;
    });
    await expect(load()).rejects.toThrow("offline");
    await expect(load()).resolves.toBe(2);
    expect(runs).toBe(2);
  });
});

describe("latestOnly (CP-7)", () => {
  it("takes only the reply to the newest request", () => {
    const gate = latestOnly();
    const first = gate.next();
    const second = gate.next();
    expect(gate.isLatest(first)).toBe(false);
    expect(gate.isLatest(second)).toBe(true);
  });
});
