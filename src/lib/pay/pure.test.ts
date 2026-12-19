import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import fixture from "./fixture.test-data.json";
import { payJobsFrom } from "./jobs";
import {
  again,
  answer,
  back,
  compareWithHome,
  initialState,
  k2,
  nf,
  resultFor,
  RESULT_Q,
  sheetSections,
  showsFigure,
  start,
  tradeBySlug,
  tradeSlug,
} from "./pure";
import { CERTS, EXPERIENCES, type PayPayload } from "./types";

/**
 * ORDER 697. The fixture is what RecOS's /api/public/pay-check computes from
 * the rows stored on 2 December 2026 with every proposed mapping approved
 * (src/lib/pay-check/data.ts publicPayload, audited there figure by figure).
 */
const payload = fixture as unknown as PayPayload;
const trade = (key: string) => payload.trades.find((t) => t.key === key)!;

describe("no empty slip (step 5)", () => {
  it("every offered trade gives a figure for every combination of answers", () => {
    expect(payload.trades.length).toBe(40);
    for (const t of payload.trades) {
      for (const c of CERTS) {
        for (const e of EXPERIENCES) {
          const r = resultFor(t, c, e);
          expect(r, `${t.key} ${c}/${e}`).not.toBeNull();
          expect(r!.hourly).toBeGreaterThan(0);
        }
      }
    }
  });

  it("the stamp NO FIGURE YET exists nowhere in the page's code", () => {
    const dir = path.join(__dirname, "..", "..");
    for (const f of ["components/pay/PayCheck.tsx", "lib/pay/pure.ts", "lib/pay/texts.ts", "app/info-salary/pay-page.tsx"]) {
      expect(readFileSync(path.join(dir, f), "utf8")).not.toMatch(/NO FIGURE YET/i);
    }
  });

  it("an unoffered or unknown trade's address finds nothing, so /pay/<it> falls back to /pay", () => {
    expect(tradeBySlug(payload, "quality-inspector")).toBeNull();
    expect(tradeBySlug(payload, "no-such-trade")).toBeNull();
    expect(tradeBySlug(payload, "../x")).toBeNull();
    expect(tradeBySlug(payload, "tig-welder")?.key).toBe("tig_welder");
    expect(tradeSlug("mig_mag_welder")).toBe("mig-mag-welder");
  });
});

describe("the figures the order's DONE WHEN names", () => {
  it("carpenter: 260.45 without certificate after a year, 276.48 only approved in Norway, month 43,840 to 52,840", () => {
    const c = trade("carpenter");
    expect(resultFor(c, "none", "1to5")!.hourly).toBe(260.45);
    expect(resultFor(c, "own", "1to5")!.hourly).toBe(260.45);
    expect(resultFor(c, "approved", "1to5")!.hourly).toBe(276.48);
    const r = resultFor(c, "none", "1to5")!;
    expect(r.kind).toBe("legal");
    expect(`${nf(r.month!.low, "en")} - ${nf(r.month!.high, "en")}`).toBe("43,840 - 52,840");
    expect(r.month!.year).toBe(2025);
  });

  it("fish production worker, six years, home-country certificate: 236.09 and the skilled-rate box", () => {
    const r = resultFor(trade("fish_production_worker"), "own", "6plus")!;
    expect(r.hourly).toBe(236.09);
    expect(r.kind).toBe("legal");
    expect(r.skilledBox).toEqual({ skilledRate: 252.09, currentRate: 236.09, building: false });
  });

  it("cook: the hotels and restaurants minimum; welder: the typical hour, labelled typical", () => {
    expect(resultFor(trade("cook"), "none", "lt1")).toMatchObject({ kind: "legal", hourly: 215.29 });
    expect(resultFor(trade("tig_welder"), "approved", "6plus")).toMatchObject({ kind: "typical" });
  });
});

describe("the certificate rule", () => {
  it("a home-country certificate never gives a skilled rate, in any sector", () => {
    for (const t of payload.trades) {
      for (const e of EXPERIENCES) {
        expect(resultFor(t, "own", e)!.hourly, `${t.key} ${e}`).toBe(resultFor(t, "none", e)!.hourly);
      }
    }
  });
});

describe("the flow", () => {
  it("the figure shows only after the last answer: six questions, or four with the trade given", () => {
    let s = initialState(payload, null);
    expect(showsFigure(s)).toBe(false);
    s = start(s);
    expect(s.q).toBe(0);
    const answers = [
      ["field", "Construction"],
      ["trade", "carpenter"],
      ["exp", "1to5"],
      ["cert", "none"],
      ["eng", "Basic"],
      ["nor", "None"],
    ] as const;
    for (const [k, v] of answers) {
      expect(showsFigure(s)).toBe(false);
      s = answer(s, payload, k, v);
    }
    expect(s.q).toBe(RESULT_Q);
    expect(showsFigure(s)).toBe(true);

    let g = start(initialState(payload, trade("carpenter")));
    expect(g.q).toBe(2);
    for (const [k, v] of answers.slice(2)) g = answer(g, payload, k, v);
    expect(showsFigure(g)).toBe(true);
  });

  it("Try another trade returns to the first question and keeps nothing of the typed pay, also from an advert link", () => {
    let s = initialState(payload, trade("carpenter"));
    s = { ...s, q: RESULT_Q, home: "1200", cur: "RON", how: true };
    const a = again(s);
    expect(a.q).toBe(0);
    expect(a.given).toBe(false);
    expect(a.home).toBe("");
    expect(a.cur).toBe("EUR");
    expect(a.how).toBe(false);
    expect(a.touched.trade).toBe(false);
  });

  it("changing the field resets a trade outside it", () => {
    const s = answer(start(initialState(payload, null)), payload, "field", "Fish");
    expect(trade(s.trade).field).toBe("Fish");
  });

  it("back from the first question returns to the blank slip, never to sign-up", () => {
    const s = start(initialState(payload, null));
    expect(back(s).q).toBe(-1);
    expect(back(back(s)).q).toBe(-1);
  });
});

describe("the comparison with a typed pay", () => {
  it("never changes the figure: it reads the net and the rate only", () => {
    const r = resultFor(trade("carpenter"), "none", "1to5")!;
    const before = JSON.stringify(r);
    compareWithHome(r, 900, payload.fx.EUR!.nokPerUnit);
    expect(JSON.stringify(r)).toBe(before);
  });

  it("a pay close to the net names the middle of the trade instead of a multiplier", () => {
    const r = resultFor(trade("carpenter"), "none", "1to5")!;
    const net = (r.net as { amount: number }).amount / payload.fx.EUR!.nokPerUnit;
    expect(compareWithHome(r, net, payload.fx.EUR!.nokPerUnit)).toMatchObject({ kind: "close", middle: true });
    expect(compareWithHome(r, 100, payload.fx.EUR!.nokPerUnit).kind).toBe("times");
    expect(compareWithHome(r, 0, payload.fx.EUR!.nokPerUnit).kind).toBe("zero");
  });
});

describe("formatting and the sheet", () => {
  it("keeps the source's ore", () => {
    expect(k2(260.45)).toBe("260,45");
    expect(k2(244.5)).toBe("244,50");
    expect(k2(29)).toBe("29");
  });

  it("names travel and tools for building trades only, and the work only with a role text", () => {
    expect(sheetSections(trade("carpenter"))).toEqual(["ot", "add", "mv", "work", "src"]);
    expect(sheetSections(trade("cook"))).toEqual(["ot", "mv", "src"]);
  });
});

describe("step 2's jobs", () => {
  it("are the real open jobs of the trade, counted, with the first three linking to their pages", () => {
    const card = (id: string, key: string, state: "open" | "closed" = "open") =>
      ({ id, kind: "market", state, trade: { key, en: key, no: key }, title: `T ${id}`, place: "Bergen", zone: null }) as never;
    const out = payJobsFrom([card("M-1", "carpenter"), card("M-2", "carpenter"), card("M-3", "carpenter", "closed"), card("M-4", "welder"), card("M-5", "carpenter"), card("M-6", "carpenter")], ["carpenter", null]);
    expect(out.carpenter.count).toBe(4);
    expect(out.carpenter.first.map((j) => j.href)).toEqual(["/jobs/m/M-1", "/jobs/m/M-2", "/jobs/m/M-5"]);
    expect(out.welder).toBeUndefined();
  });
});
