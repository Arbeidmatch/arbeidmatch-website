import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../..");
const LOADER = ["next", "font", "google"].join("/");

describe("the site's fonts come from our own host", () => {
  it("no file imports the Google font loader, which downloads at build time and failed production builds", () => {
    const users = readdirSync(SRC, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(tsx?|jsx?|mjs)$/.test(f))
      .filter((f) => new RegExp(`from\\s+["']${LOADER}["']`).test(readFileSync(path.join(SRC, f), "utf8")));
    expect(users).toEqual([]);
  });

  it("every font file the two modules name is in the repository folder", () => {
    const here = readdirSync(__dirname);
    const named = ["site-fonts.ts", "pay-fonts.ts"].flatMap((f) =>
      [...readFileSync(path.join(__dirname, f), "utf8").matchAll(/src: "\.\/([^"]+)"/g)].map((m) => m[1]),
    );
    expect(named).toHaveLength(8);
    for (const file of named) expect(here).toContain(file);
  });
});
