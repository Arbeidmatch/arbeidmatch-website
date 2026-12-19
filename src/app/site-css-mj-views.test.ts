import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/site.css"), "utf8");

// ORDER 1132: on a tablet and a phone the four reactions run down the right edge, so the photo's views count
// sits bottom left, under the place line, and the computer layout keeps it bottom right.
describe("market job photo keeps its views count clear of the reactions", () => {
  it("the computer rule keeps the views count at the right", () => {
    expect(css).toContain(".ams .mj-photo .mj-views{position:absolute;right:28px;bottom:28px;color:var(--white)}");
  });

  it("at 1023px and below the views count moves to the left and the caption leaves it room", () => {
    const at = css.indexOf("  .ams .mj-react{bottom:calc(96px + var(--ck-h,0px) + env(safe-area-inset-bottom))}");
    expect(at).toBeGreaterThan(-1);
    const rail = css.slice(at, at + 600);
    expect(rail).toContain(".ams .mj-photo .mj-views{right:auto;left:28px;bottom:26px}");
    expect(rail).toContain(".ams .mj-photo .mj-head{padding-bottom:28px}");
  });

  it("on a phone the views count is bottom left", () => {
    const phone = css.slice(css.indexOf("@media (max-width:760px)"));
    expect(phone).toContain(".ams .mj-photo .mj-views{right:auto;left:20px;bottom:20px}");
    expect(phone).not.toContain(".ams .mj-photo .mj-views{right:20px");
  });
});
