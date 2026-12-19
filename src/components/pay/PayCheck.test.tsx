import { readFileSync } from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import fixture from "@/lib/pay/fixture.test-data.json";
import { initialState, RESULT_Q, type FlowState } from "@/lib/pay/pure";
import type { PayPayload } from "@/lib/pay/types";

import PayCheck, { type PayCheckProps } from "./PayCheck";

vi.mock("server-only", () => ({}));

/** ORDER 697, step 16: what the page shows and what it never sends. */
const payload = fixture as unknown as PayPayload;
const carpenter = payload.trades.find((t) => t.key === "carpenter")!;

function html(state: FlowState, over: Partial<PayCheckProps> = {}): string {
  return renderToStaticMarkup(
    <PayCheck
      payload={payload}
      given={null}
      lang="en"
      jobs={{ carpenter: { count: 2, first: [{ id: "M-1", title: "Carpenter, Bergen", place: "Bergen", href: "/jobs/m/M-1" }] } }}
      registerHref="/candidate-register"
      employersHref="/for-employers"
      newsletterHref="/newsletter"
      langHref={{ en: "/info-salary", no: "/info-salary?lang=no" }}
      initial={state}
      {...over}
    />,
  );
}

const base: FlowState = { ...initialState(payload, null), field: "Construction", trade: "carpenter", exp: "1to5", cert: "none" };

describe("the pay check page", () => {
  it("shows no figure on the first screen nor on any question", () => {
    for (let q = -1; q < RESULT_Q; q += 1) {
      const out = html({ ...base, q });
      expect(out, `q ${q}`).not.toContain('data-testid="pay-hourly"');
      expect(out, `q ${q}`).not.toMatch(/260|276|43,840|52,840/);
    }
  });

  it("shows the legal figure, the typical month and the net only on the result", () => {
    const out = html({ ...base, q: RESULT_Q });
    expect(out).toContain('data-testid="pay-hourly"');
    expect(out).toContain(">260<");
    expect(out).toContain(",45 kr");
    expect(out).toContain("LEGAL MINIMUM, PER HOUR");
    expect(out).toContain("43,840 - 52,840");
    expect(out).toContain("Try another trade");
    expect(out).toContain("37.5 hours a week, after 25 % tax.");
  });

  it("a typical trade is labelled typical", () => {
    const out = html({ ...base, field: "Industry", trade: "tig_welder", cert: "approved", exp: "6plus", q: RESULT_Q });
    expect(out).toContain("TYPICAL, PER HOUR");
    expect(out).not.toContain("LEGAL MINIMUM");
  });

  it("the hourly figure and the net do not change with the typed pay", () => {
    const pick = (out: string) => [out.match(/data-testid="pay-hourly">([^<]*)</)?.[1], out.match(/data-testid="pay-net">([^<]*)</)?.[1]];
    const a = pick(html({ ...base, q: RESULT_Q, home: "" }));
    const b = pick(html({ ...base, q: RESULT_Q, home: "900" }));
    const c = pick(html({ ...base, q: RESULT_Q, home: "5000", cur: "RON" }));
    expect(a[0]).toBe("260");
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it("a home-country certificate in building gets the approval box, never the skilled rate", () => {
    const out = html({ ...base, cert: "own", q: RESULT_Q });
    expect(out).toContain(">260<");
    expect(out).toContain("Your trade certificate counts once Norway approves it.");
  });

  it("there is no way from the first screen or a question to registration", () => {
    for (let q = -1; q <= RESULT_Q; q += 1) expect(html({ ...base, q })).not.toContain("/candidate-register");
    expect(html({ ...base, step: 1, q: RESULT_Q })).toContain("/candidate-register");
  });

  it("step 2 shows the real jobs, and says so plainly with none", () => {
    const out = html({ ...base, step: 1, q: RESULT_Q });
    expect(out).toContain('data-testid="pay-job-count">2<');
    expect(out).toContain("/jobs/m/M-1");
    const none = html({ ...base, step: 1, q: RESULT_Q }, { jobs: {} });
    expect(none).toContain('data-testid="pay-no-jobs"');
    expect(none).toContain("/newsletter");
  });

  it("a trade given by the address asks four questions", () => {
    const out = html(initialState(payload, carpenter), { given: "carpenter" });
    expect(out).toContain("Four short answers");
  });

  it("speaks Norwegian", () => {
    expect(html({ ...base, q: RESULT_Q }, { lang: "no" })).toContain("MINSTELØNN ETTER LOV, PER TIME");
  });
});

describe("what the page sends", () => {
  it("the page's code makes no request: nothing typed leaves the browser", () => {
    const dir = path.join(__dirname, "..", "..");
    for (const f of ["components/pay/PayCheck.tsx", "lib/pay/pure.ts"]) {
      const src = readFileSync(path.join(dir, f), "utf8");
      expect(src, f).not.toMatch(/\bfetch\(|sendBeacon|XMLHttpRequest|localStorage|sessionStorage|document\.cookie/);
    }
  });

  it("the one read carries no answer: a GET to the public read with only the preview header", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    });
    const { fetchPayCheck } = await import("@/lib/pay/fetch");
    expect(await fetchPayCheck(null)).toBeNull();
    expect(await fetchPayCheck("tok.en-123456")).toBeNull();
    vi.unstubAllGlobals();
    expect(calls).toHaveLength(2);
    for (const c of calls) {
      expect(c.url).toMatch(/\/api\/public\/pay-check$/);
      expect(c.init.method ?? "GET").toBe("GET");
      expect(c.init.body).toBeUndefined();
    }
    expect(calls[0].init.headers).toEqual({});
    expect(calls[1].init.headers).toEqual({ "x-market-preview": "tok.en-123456" });
  });
});

describe("the figure's count-up", () => {
  // Live 11 Dec 2026: keyed on its own frames (counting === 0), the first frame cancelled the
  // animation and the figure froze at 1. It must be keyed on the run each last answer starts.
  it("is keyed on the run, never on its own frames", () => {
    const src = readFileSync(path.join(__dirname, "PayCheck.tsx"), "utf8");
    expect(src).toContain("}, [countRun]);");
    expect(src).not.toMatch(/\[counting === 0/);
  });
});
