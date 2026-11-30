import { describe, expect, it } from "vitest";

import { POST as start } from "./consent/start/route";
import { POST as verify } from "./consent/verify/route";
import { POST as generate } from "./generate/route";

/**
 * The e-mail code path was retired on 30 November 2026: a new CV is saved to the
 * candidate's profile after sign-in. An old open tab is told what to do.
 */
describe("the retired e-mail code path", () => {
  it.each([
    ["consent/start", start],
    ["consent/verify", verify],
    ["generate", generate],
  ])("%s answers 410 with the way forward", async (_name, handler) => {
    const res = handler();
    expect(res.status).toBe(410);
    const body = (await res.json()) as { code?: string; error?: string };
    expect(body.code).toBe("moved_to_profile");
    expect(body.error).toContain("ArbeidMatch profile");
  });
});
