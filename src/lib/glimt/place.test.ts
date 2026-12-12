import { describe, expect, it } from "vitest";
import { PLACE_KEY, readPlace, writePlace } from "./place";

const jobs = [
  { id: "a", city: "Oslo", title: "Plumber", industry: "CONSTRUCTION" },
  { id: "b", city: "Bergen", title: "Welder", industry: "INDUSTRY" },
];
const store = (init?: string) => {
  const m = new Map<string, string>(init ? [[PLACE_KEY, init]] : []);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("glimt place (ORDER 952)", () => {
  it("is written and read back with the job and the filters", () => {
    const s = store();
    writePlace({ jobId: "b", filter: { city: "Bergen", role: null, industry: null }, perPage: 2 }, s);
    expect(readPlace(jobs, s)).toEqual({ jobId: "b", filter: { city: "Bergen", role: null, industry: null }, perPage: 2 });
    expect(s.getItem(PLACE_KEY)).not.toMatch(/name|email|phone/i);
  });
  it("is ignored when the job is gone or no longer matches its filters", () => {
    expect(readPlace(jobs, store(JSON.stringify({ jobId: "zz", filter: {}, perPage: 1 })))).toBeNull();
    expect(readPlace(jobs, store(JSON.stringify({ jobId: "a", filter: { city: "Bergen" }, perPage: 1 })))).toBeNull();
  });
  it("is ignored when storage is missing, broken or throws", () => {
    expect(readPlace(jobs, store())).toBeNull();
    expect(readPlace(jobs, store("{nope"))).toBeNull();
    expect(readPlace(jobs, { getItem: () => { throw new Error("denied"); } })).toBeNull();
    expect(() => writePlace({ jobId: "a", filter: { city: null, role: null, industry: null }, perPage: null }, { setItem: () => { throw new Error("full"); } })).not.toThrow();
  });
});
