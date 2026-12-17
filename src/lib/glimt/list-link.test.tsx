import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DeskFilters } from "@/components/glimt/GlimtFeed";
import { getListLink, listChipsShown, narrowToListIds, publishListLink, resetListLink, subscribeListLink, type ListChip } from "./list-link";

/**
 * ORDER 955: the job list's choices reach Glimt through one small store; the feed's base is
 * exactly the jobs the list leaves, in its order.
 */
const JOBS = ["a", "b", "c", "d", "e"].map((id) => ({ id, title: `Job ${id}` }));
const chip = (key: string): ListChip => ({ key, label: key, remove: () => undefined });

afterEach(() => resetListLink());

describe("the feed's base", () => {
  it("with ids published, is those jobs in that order; the jobs the list does not name are left out", () => {
    expect(narrowToListIds(JOBS, { active: true, ids: ["d", "a", "c"] }).map((j) => j.id)).toEqual(["d", "a", "c"]);
  });

  it("with no choice active, is every job as it came", () => {
    expect(narrowToListIds(JOBS, { active: false, ids: ["d"] })).toBe(JOBS);
  });

  it("skips an id the feed does not have (a closed advert on a stale index)", () => {
    expect(narrowToListIds(JOBS, { active: true, ids: ["zz", "b", "yy", "e"] }).map((j) => j.id)).toEqual(["b", "e"]);
  });

  it("draws a job once, even if the list names its id twice", () => {
    expect(narrowToListIds(JOBS, { active: true, ids: ["b", "b"] }).map((j) => j.id)).toEqual(["b"]);
  });

  it("leaves no job when the choices leave none: the end card, never every job", () => {
    expect(narrowToListIds(JOBS, { active: true, ids: [] })).toEqual([]);
  });
});

describe("the store", () => {
  it("tells its listeners when the list publishes and when it goes away", () => {
    const seen = vi.fn();
    const off = subscribeListLink(seen);
    publishListLink({ active: true, ids: ["a"], chips: [chip("t-welder")], clear: () => undefined });
    expect(getListLink().ids).toEqual(["a"]);
    resetListLink();
    expect(getListLink().active).toBe(false);
    expect(seen).toHaveBeenCalledTimes(2);
    off();
    publishListLink({ active: true, ids: [], chips: [], clear: () => undefined });
    expect(seen).toHaveBeenCalledTimes(2);
  });
});

describe("the chips Glimt shows", () => {
  it("shows up to three as they are", () => {
    const r = listChipsShown([chip("a"), chip("b"), chip("c")]);
    expect(r.more).toBe(0);
    expect(r.shown.map((c) => c.key)).toEqual(["a", "b", "c"]);
  });

  it("shows the first two and one '+N more' beyond three", () => {
    const r = listChipsShown([chip("a"), chip("b"), chip("c"), chip("d"), chip("e")]);
    expect(r.shown.map((c) => c.key)).toEqual(["a", "b"]);
    expect(r.more).toBe(3);
  });
});

describe("the Filters button in the job frame on a computer", () => {
  const rows = [
    { key: "city", label: "City", value: "All", onPress: () => undefined },
    { key: "role", label: "Role", value: "All", onPress: () => undefined },
    { key: "industry", label: "Industry", value: "All", onPress: () => undefined },
  ];
  const draw = (open: boolean, count = 0, fromList: Array<{ key: string; label: string; onClear: () => void }> = []) =>
    renderToStaticMarkup(<DeskFilters open={open} count={count} rows={rows} fit={{ on: false, onPress: () => undefined }} fromList={fromList} onToggle={() => undefined} onClose={() => undefined} />);

  it("is one button, with no list until it is pressed", () => {
    const html = draw(false);
    expect(html.match(/aria-label="Filters"/g)).toHaveLength(1);
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="dialog"');
  });

  it("opens the four rows, City, Role, Industry and Might fit", () => {
    const html = draw(true);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('role="dialog"');
    expect([...html.matchAll(/<span>(City|Role|Industry|Might fit)<\/span>/g)].map((m) => m[1])).toEqual(["City", "Role", "Industry", "Might fit"]);
    expect(html).toContain('role="switch"');
  });

  it("shows the gold count badge when a filter is chosen, and the list's own choices on top", () => {
    expect(draw(false, 0)).not.toMatch(/background:#E2C472/);
    expect(draw(false, 2)).toMatch(/background:#E2C472[^>]*>2</);
    const open = draw(true, 1, [{ key: "t-welder", label: "Welder", onClear: () => undefined }]);
    expect(open.indexOf("From the job list")).toBeGreaterThan(-1);
    expect(open.indexOf("From the job list")).toBeLessThan(open.indexOf("<span>City</span>"));
    expect(open).toContain("Welder");
  });

  it("is placed in the job frame above the category line, and the header has no Filters button", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/components/glimt/GlimtFeed.tsx", "utf8").replace(/\r\n/g, "\n");
    const one = src.slice(src.indexOf("const deskOne ="), src.indexOf("const deskGrid ="));
    expect(one.indexOf("<DeskFilters")).toBeGreaterThan(-1);
    expect(one.indexOf("<DeskFilters")).toBeLessThan(one.indexOf('setQp("industry")'));
    const start = src.indexOf('<header className="gd-head');
    const head = src.slice(start, src.indexOf("</header>", start));
    expect(head).not.toMatch(/Filters/);
  });
});
