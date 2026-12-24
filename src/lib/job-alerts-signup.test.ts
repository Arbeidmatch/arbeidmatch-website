import { describe, expect, it } from "vitest";

import { ALERTS_SUBSCRIBED_KEY } from "@/lib/job-detail/leave-rules";
import { signUpForAlerts } from "./job-alerts-signup";

function deps(status: number, body: unknown) {
  const stored = new Map<string, string>();
  const sent: unknown[] = [];
  return {
    stored,
    sent,
    d: {
      fetch: (async (_url: string, init?: RequestInit) => {
        sent.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify(body), { status });
      }) as unknown as typeof fetch,
      storage: { setItem: (k: string, v: string) => void stored.set(k, v) },
      now: () => 1234,
    },
  };
}

const input = { email: " test@example.invalid ", trade: "Welder", notifyConsent: true, dataConsent: false };

describe("signUpForAlerts (CP-3)", () => {
  it("marks the visitor subscribed when the sign-up is saved", async () => {
    const t = deps(200, { success: true });
    await expect(signUpForAlerts(input, t.d)).resolves.toEqual({ ok: true });
    expect(t.stored.get(ALERTS_SUBSCRIBED_KEY)).toBe("1234");
  });

  it("sends each consent as given, never one tick as both", async () => {
    const t = deps(200, { success: true });
    await signUpForAlerts(input, t.d);
    expect(t.sent[0]).toEqual({ email: "test@example.invalid", trade: "Welder", notifyConsent: true, dataConsent: false, website: "" });
  });

  it("does not mark the visitor when the sign-up fails, and says why", async () => {
    const t = deps(400, { success: false, error: "Invalid input." });
    await expect(signUpForAlerts(input, t.d)).resolves.toEqual({ ok: false, error: "Invalid input." });
    expect(t.stored.size).toBe(0);
  });
});
