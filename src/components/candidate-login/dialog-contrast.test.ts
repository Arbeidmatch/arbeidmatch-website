import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ORDER 690: every text in the candidate's create face holds 4.5 to 1 against
 * what is behind it, in the market job's white dialog (.embed) and on the
 * navy page. The colours are read from the stylesheet itself, so a change that
 * dims a text fails here.
 */
const css = readFileSync(join(__dirname, "CandidateLogin.module.css"), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");

type Rgba = [number, number, number, number];

function rules(): { sel: string; body: string }[] {
  const out: { sel: string; body: string }[] = [];
  const re = /([^{}@]+)\{([^{}]*)\}/g;
  for (const m of css.matchAll(re)) for (const sel of m[1].split(",")) out.push({ sel: sel.trim(), body: m[2] });
  return out;
}
const RULES = rules();

function declared(sel: string, prop: string): string | null {
  let v: string | null = null;
  for (const r of RULES) {
    if (r.sel !== sel) continue;
    const m = new RegExp("(?:^|[; \n])" + prop + " *: *([^;]+)").exec(r.body);
    if (m) v = m[1].trim();
  }
  return v;
}

function resolve(value: string, scope: string): string {
  return value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => declared(scope, name) ?? declared(".page", name) ?? "#000");
}

function parse(value: string): Rgba {
  if (/^#[0-9a-f]{3}$/i.test(value)) value = "#" + value.slice(1).replace(/./g, "$&$&");
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return [parseInt(hex[1].slice(0, 2), 16), parseInt(hex[1].slice(2, 4), 16), parseInt(hex[1].slice(4), 16), 1];
  const rgba = /^rgba?\(([^)]+)\)$/.exec(value);
  if (!rgba) throw new Error(`cannot read colour ${value}`);
  const p = rgba[1].split(",").map((x) => Number(x.trim()));
  return [p[0], p[1], p[2], p[3] ?? 1];
}

function over(top: Rgba, under: Rgba): Rgba {
  const a = top[3];
  return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
}

function lum([r, g, b]: Rgba): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function ratio(fg: Rgba, bg: Rgba): number {
  const a = lum(over(fg, bg));
  const b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const colour = (sel: string, prop: string, scope: string): Rgba | null => {
  const v = declared(sel, prop);
  return v ? parse(resolve(v, scope)) : null;
};

describe("the create face reads at 4.5 to 1", () => {
  // [text selector, the selector whose background it sits on (null: the dialog itself)]
  const embedPairs: [string, string | null][] = [
    [".embed .label", null],
    [".embed .choice", ".embed .choice"],
    [".embed .choice", ".embed .choiceOn"],
    [".embed .notice", ".embed .notice"],
    [".embed .consent", ".embed .consent"],
    [".embed .consent a", ".embed .consent"],
    [".embed .hint", null],
    [".embed .link", null],
    [".embed .input", ".embed .input"],
    [".embed .primary", ".primary"],
    [".error", ".error"],
  ];
  for (const [text, ground] of embedPairs) {
    it(`${text} in the white dialog`, () => {
      const fg = colour(text, "color", ".embed") ?? colour(text.replace(/^\.embed /, ""), "color", ".embed");
      expect(fg, `no colour for ${text}`).not.toBeNull();
      const white: Rgba = [255, 255, 255, 1];
      const bg = ground ? (colour(ground, "background", ".embed") ?? white) : white;
      expect(ratio(fg as Rgba, over(bg, white))).toBeGreaterThanOrEqual(4.5);
    });
  }

  const navy = over([5, 12, 26, 0.94], [13, 27, 42, 1]);
  const pagePairs: [string, Rgba][] = [
    [".label", navy],
    [".hint", navy],
    [".divider", navy],
    [".powered", navy],
    [".powered a", navy],
    [".notice", over([201, 168, 76, 0.1], navy)],
    [".link", navy],
    [".input", navy],
    [".consent", over([201, 168, 76, 0.06], navy)],
    [".choice", navy],
    [".lang", navy],
    [".title", navy],
    [".sub", navy],
  ];
  for (const [text, bg] of pagePairs) {
    it(`${text} on the navy page`, () => {
      const fg = colour(text, "color", ".page");
      expect(fg, `no colour for ${text}`).not.toBeNull();
      expect(ratio(fg as Rgba, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("a disabled link keeps enough of its colour to read", () => {
    const op = Number(declared(".link:disabled", "opacity"));
    const fg = over([...(colour(".link", "color", ".page") as Rgba).slice(0, 3), op] as Rgba, navy);
    expect(ratio(fg, navy)).toBeGreaterThanOrEqual(4.5);
  });
});
