import { afterEach, describe, expect, it, vi } from "vitest";

import { PREMIUM_JWT_SECRET_MISSING, premiumJwtSecretProblem, signPremiumJwt, verifyPremiumJwt } from "./jwt";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("premium signing secret (ORDER 780)", () => {
  it("names the missing variable when it is empty or blank", () => {
    expect(premiumJwtSecretProblem({} as NodeJS.ProcessEnv)).toBe(PREMIUM_JWT_SECRET_MISSING);
    expect(premiumJwtSecretProblem({ PREMIUM_JWT_SECRET: "   " } as NodeJS.ProcessEnv)).toBe(PREMIUM_JWT_SECRET_MISSING);
    expect(PREMIUM_JWT_SECRET_MISSING).toMatch(/^PREMIUM_JWT_SECRET is not configured/);
  });

  it("refuses to sign with the clear message when the variable is absent", async () => {
    vi.stubEnv("PREMIUM_JWT_SECRET", "");
    await expect(signPremiumJwt({ email: "a@example.invalid" })).rejects.toThrow(PREMIUM_JWT_SECRET_MISSING);
  });

  it("signs and verifies when the variable is set", async () => {
    vi.stubEnv("PREMIUM_JWT_SECRET", "test-only-secret-not-used-anywhere-0123456789");
    expect(premiumJwtSecretProblem()).toBeNull();
    const token = await signPremiumJwt({ email: "A@Example.invalid", plan: "monthly" });
    await expect(verifyPremiumJwt(token)).resolves.toEqual({ email: "a@example.invalid", plan: "monthly" });
  });

  it("says it in the server log at load in production when the variable is absent", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("PREMIUM_JWT_SECRET", "");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await import("./jwt");
    expect(spy).toHaveBeenCalledWith(`[premium] ${PREMIUM_JWT_SECRET_MISSING}`);
    spy.mockRestore();
  });
});
