import { describe, expect, it } from "vitest";

import { chipsThatFit, phoneContentTop } from "@/components/glimt/GlimtFeed";

describe("Glimt on a phone: the chosen filters in their own band (ORDER 951)", () => {
  it("the body starts at 74 with no chip, and 8 px under the band's height with any", () => {
    expect(phoneContentTop(0)).toBe(74);
    expect(phoneContentTop(44)).toBe(74 + 44 + 8);
    expect(phoneContentTop(82)).toBe(74 + 82 + 8);
  });

  it("every chip is drawn when two lines hold them", () => {
    // 390 wide: 358 px of row, four chips of 90, 110, 120 and 100 px.
    expect(chipsThatFit([90, 110, 120, 100], 358, 6, 56)).toBe(4);
    expect(chipsThatFit([], 358, 6, 56)).toBe(0);
  });

  it("when more than two lines are needed, what fits is drawn and a +N chip takes the last place", () => {
    const widths = [200, 200, 200, 200];
    const k = chipsThatFit(widths, 358, 6, 56);
    expect(k).toBeLessThan(4);
    // The kept chips and the +N chip use no more than two lines.
    let lines = 1;
    let used = 0;
    for (const w of [...widths.slice(0, k), 56]) {
      const need = used === 0 ? w : used + 6 + w;
      if (need <= 358) used = need;
      else (lines += 1, (used = w));
    }
    expect(lines).toBeLessThanOrEqual(2);
  });
});
