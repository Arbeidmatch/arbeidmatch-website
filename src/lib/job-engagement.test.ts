import { describe, expect, it } from "vitest";
import { firstToday, isBotAgent, osloDay } from "./job-engagement";

const JOB = "11111111-2222-3333-4444-555555555555";
const OTHER = "99999999-2222-3333-4444-555555555555";

describe("ORDER 602: one view and one share per visitor per job per day", () => {
  it("counts the first share and not a repeat the same day", () => {
    const one = firstToday(undefined, "share", JOB, "2026-11-30");
    expect(one.first).toBe(true);
    const two = firstToday(one.cookie, "share", JOB, "2026-11-30");
    expect(two.first).toBe(false);
  });

  it("keeps views, shares and jobs apart", () => {
    const shared = firstToday(undefined, "share", JOB, "2026-11-30").cookie;
    expect(firstToday(shared, "view", JOB, "2026-11-30").first).toBe(true);
    expect(firstToday(shared, "share", OTHER, "2026-11-30").first).toBe(true);
  });

  it("counts again the next day", () => {
    const today = firstToday(undefined, "view", JOB, "2026-11-30").cookie;
    expect(firstToday(today, "view", JOB, "2026-12-01").first).toBe(true);
  });

  it("ignores a cookie somebody wrote by hand", () => {
    expect(firstToday("2026-11-30|<script>", "view", JOB, "2026-11-30").first).toBe(true);
  });

  it("knows a bot and an empty user agent", () => {
    expect(isBotAgent("facebookexternalhit/1.1")).toBe(true);
    expect(isBotAgent("")).toBe(true);
    expect(isBotAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe(false);
  });

  it("uses the Oslo day", () => {
    expect(osloDay(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12-01");
  });
});
