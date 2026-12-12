import { describe, expect, it } from "vitest";

import { forgetListExit, isListAddress, jobPathOf, listExitFor, rememberListExit } from "./list-return";

function store() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("returning from a job to the list as it was left (ORDER 1023)", () => {
  it("came from a filtered list: that list is given back", () => {
    const s = store();
    rememberListExit(s, "/stilling/tiler-oslo", "/jobs?trade=tiler&county=oslo&sort=new&page=2");
    expect(listExitFor(s, "/stilling/tiler-oslo")).toBe("/jobs?trade=tiler&county=oslo&sort=new&page=2");
  });

  it("opened directly, or a different job: nothing to go back to, the crumb stays the link to /jobs", () => {
    const s = store();
    expect(listExitFor(s, "/stilling/tiler-oslo")).toBeNull();
    rememberListExit(s, "/jobs/m/abc", "/jobs?trade=tiler");
    expect(listExitFor(s, "/jobs/m/other")).toBeNull();
  });

  it("forgets once used", () => {
    const s = store();
    rememberListExit(s, "/jobs/m/abc", "/jobs");
    forgetListExit(s);
    expect(listExitFor(s, "/jobs/m/abc")).toBeNull();
  });

  it("only an address of the job list is a list", () => {
    expect(isListAddress("/jobs?q=x")).toBe(true);
    expect(isListAddress("/jobs/tiler")).toBe(true);
    expect(isListAddress("/jobs/m/abc")).toBe(false);
    expect(isListAddress("https://evil.example/jobs")).toBe(false);
    const s = store();
    rememberListExit(s, "/stilling/a", "//evil.example");
    expect(listExitFor(s, "/stilling/a")).toBeNull();
  });

  it("job links: own and market, with query or not; other links are not jobs", () => {
    const o = "https://www.arbeidmatch.no";
    expect(jobPathOf("/stilling/tiler-oslo", o)).toBe("/stilling/tiler-oslo");
    expect(jobPathOf("/jobs/m/abc?lang=no", o)).toBe("/jobs/m/abc");
    expect(jobPathOf("/jobs?trade=x", o)).toBeNull();
    expect(jobPathOf("https://other.example/stilling/a", o)).toBeNull();
  });
});
