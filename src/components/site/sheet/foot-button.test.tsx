import { readFileSync } from "node:fs";
import { join } from "node:path";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { Icon } from "@/components/site/Icon";

const css = readFileSync(join(process.cwd(), "src/app/site.css"), "utf8");

// The labels the windows put in their foot (ORDER 1029): the longest of each kind, in the worst language.
const LABELS: Array<[string, "x" | "check" | "send"]> = [
  ["Close", "x"],
  ["Lukk", "x"],
  ["Done", "check"],
  ["Ferdig", "check"],
  ["Bekreft", "check"],
  ["Sender ...", "send"],
  ["Send message", "send"],
  ["Send forespørsel", "send"],
  ["Si ifra", "send"],
  ["Be om invitasjon", "send"],
  ["Request invitation", "send"],
  ["Create profile", "send"],
];

const foot = renderToStaticMarkup(
  <div className="ams">
    <div style={{ width: "100%", display: "flex", flexDirection: "column" }}>
      <footer className="sh-foot">
        <p className="sh-err">An error line that must not stretch the button.</p>
        {LABELS.map(([label, icon]) => (
          <button key={label} type="button" className="btn gold" data-label={label}>
            <Icon name={icon} />
            {label}
          </button>
        ))}
        <p>A note under the button.</p>
      </footer>
      <div className="sh-plain">
        <button type="button" className="btn gold" data-label="plain">
          <Icon name="check" />
          Ferdig
        </button>
      </div>
    </div>
  </div>,
);

describe("the bottom button of every window is 160 x 44 (ORDER 1029)", () => {
  let browser: Awaited<ReturnType<typeof chromium.launch>>;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
  });

  for (const [name, width] of [["1440", 1440], ["390", 390]] as const) {
    it(`measures 160 x 44, at the right of the foot, at ${name}`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.setContent(`<html><head><style>:root{--gold:#C9A84C;--gold-hi:#E5CB7A;--gold-lo:#A98A33;--navy:#0D1B2A}${css}</style></head><body>${foot}</body></html>`);
      const boxes = await page.$$eval(".ams button.btn", (els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          const f = (e.closest(".sh-foot, .sh-plain") as HTMLElement).getBoundingClientRect();
          return { label: e.getAttribute("data-label"), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(f.right - r.right), icon: !!e.querySelector("svg"), overflow: e.scrollWidth > e.clientWidth };
        }),
      );
      await page.close();
      expect(boxes.length).toBe(LABELS.length + 1);
      for (const b of boxes) {
        expect(b, b.label ?? "").toMatchObject({ w: 160, h: 44, icon: true, overflow: false });
        expect(b.right).toBeLessThanOrEqual(16);
      }
    });
  }
});
