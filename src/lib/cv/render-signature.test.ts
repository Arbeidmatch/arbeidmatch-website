import { describe, expect, it } from "vitest";

import { signCvRender, verifyCvRender } from "@/lib/cv/render-signature";

/** The same vector is pinned in RecOS's cv-builder-rules.test.ts: both sides sign alike. */
const VECTOR = {
  secret: "test-secret-not-real",
  timestamp: 1767225600,
  body: JSON.stringify({ kind: "cv", cv: { templateId: "classic" } }),
  signature: "8feedcb319f777af87aa2d8236fc429098b551a63f0551f91bab24b2dda4b799",
};

describe("the render call from RecOS", () => {
  it("signs the shared vector exactly as RecOS does", () => {
    expect(signCvRender(VECTOR.secret, VECTOR.timestamp, VECTOR.body)).toBe(VECTOR.signature);
  });

  it("accepts a fresh signed call", () => {
    const input = { timestamp: String(VECTOR.timestamp), signature: VECTOR.signature, body: VECTOR.body };
    expect(verifyCvRender(VECTOR.secret, input, VECTOR.timestamp + 30)).toBe(true);
  });

  it("refuses an unsigned, changed, old, future or wrongly keyed call", () => {
    const input = { timestamp: String(VECTOR.timestamp), signature: VECTOR.signature, body: VECTOR.body };
    const now = VECTOR.timestamp + 30;
    expect(verifyCvRender(VECTOR.secret, { ...input, signature: null }, now)).toBe(false);
    expect(verifyCvRender(VECTOR.secret, { ...input, timestamp: null }, now)).toBe(false);
    expect(verifyCvRender(VECTOR.secret, { ...input, body: VECTOR.body.replace("classic", "modern") }, now)).toBe(false);
    expect(verifyCvRender(VECTOR.secret, input, VECTOR.timestamp + 301)).toBe(false);
    expect(verifyCvRender(VECTOR.secret, input, VECTOR.timestamp - 61)).toBe(false);
    expect(verifyCvRender("another-secret", input, now)).toBe(false);
    expect(verifyCvRender(null, input, now)).toBe(false);
  });
});
