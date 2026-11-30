import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { renderCvPdf, renderCombinedPdf } = vi.hoisted(() => ({
  renderCvPdf: vi.fn(async () => ({ bytes: new TextEncoder().encode("%PDF-1.7 cv"), fileName: "POPA_Alex_CV.pdf", kind: "cv" })),
  renderCombinedPdf: vi.fn(async () => ({ bytes: new TextEncoder().encode("%PDF-1.7 both"), fileName: "POPA_Alex_Combined.pdf", kind: "combined" })),
}));
vi.mock("@/lib/cv/pdf", () => ({ renderCvPdf, renderCombinedPdf }));

import { NextRequest } from "next/server";
import { POST } from "./route";
import { SAMPLE_CV } from "@/lib/cv/fixtures/sample-cv";
import { CV_RENDER_SIGNATURE_HEADER, CV_RENDER_TIMESTAMP_HEADER, signCvRender } from "@/lib/cv/render-signature";

const SECRET = "test-secret-not-real";
const URL_ = "https://www.arbeidmatch.no/api/cv/render-internal";

function call(body: string, ts = Math.floor(Date.now() / 1000), signature?: string | null) {
  const headers: Record<string, string> = { "content-type": "application/json", [CV_RENDER_TIMESTAMP_HEADER]: String(ts) };
  const sig = signature === undefined ? signCvRender(SECRET, ts, body) : signature;
  if (sig) headers[CV_RENDER_SIGNATURE_HEADER] = sig;
  return POST(new NextRequest(URL_, { method: "POST", body, headers }));
}

beforeEach(() => {
  process.env.CV_BUILDER_RENDER_SECRET = SECRET;
  renderCvPdf.mockClear();
  renderCombinedPdf.mockClear();
});
afterEach(() => {
  delete process.env.CV_BUILDER_RENDER_SECRET;
});

describe("the internal renderer", () => {
  it("renders a signed CV and stores nothing", async () => {
    const res = await call(JSON.stringify({ kind: "cv", cv: SAMPLE_CV }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain("POPA_Alex_CV.pdf");
    expect(renderCvPdf).toHaveBeenCalledTimes(1);
  });

  it("renders the CV and letter as one file when asked", async () => {
    const res = await call(JSON.stringify({ kind: "combined", cv: SAMPLE_CV }));
    expect(res.status).toBe(200);
    expect(renderCombinedPdf).toHaveBeenCalledTimes(1);
  });

  it("refuses an unsigned call", async () => {
    const res = await call(JSON.stringify({ kind: "cv", cv: SAMPLE_CV }), undefined, null);
    expect(res.status).toBe(403);
    expect(renderCvPdf).not.toHaveBeenCalled();
  });

  it("refuses an old call", async () => {
    const res = await call(JSON.stringify({ kind: "cv", cv: SAMPLE_CV }), Math.floor(Date.now() / 1000) - 600);
    expect(res.status).toBe(403);
  });

  it("refuses every call while the secret is missing", async () => {
    delete process.env.CV_BUILDER_RENDER_SECRET;
    const res = await call(JSON.stringify({ kind: "cv", cv: SAMPLE_CV }));
    expect(res.status).toBe(403);
  });

  it("answers 422 for a signed call whose CV is incomplete", async () => {
    const res = await call(JSON.stringify({ kind: "cv", cv: { templateId: "classic" } }));
    expect(res.status).toBe(422);
    expect(renderCvPdf).not.toHaveBeenCalled();
  });
});
