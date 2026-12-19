import { describe, expect, it } from "vitest";

import { payHrefForJobTrade } from "./pure";
import type { PayPayload } from "./types";

// His words, 17 December 2026: Check my pay on a job opens the role's pay check, never the job's own window.
describe("payHrefForJobTrade", () => {
  const payload = { trades: [{ key: "carpenter_skilled", jobTradeKey: "carpenter" }, { key: "welder", jobTradeKey: null }] } as unknown as PayPayload;

  it("opens the pay trade whose job trade is the job's", () => {
    expect(payHrefForJobTrade(payload, "carpenter", "en")).toBe("/info-salary/carpenter-skilled");
    expect(payHrefForJobTrade(payload, "carpenter", "no")).toBe("/info-salary/carpenter-skilled?lang=no");
  });

  it("falls back to the general pay check", () => {
    expect(payHrefForJobTrade(payload, "plumber", "en")).toBe("/info-salary");
    expect(payHrefForJobTrade(payload, null, "no")).toBe("/info-salary?lang=no");
  });
});
