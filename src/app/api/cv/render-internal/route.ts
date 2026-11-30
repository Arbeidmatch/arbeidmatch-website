import { NextRequest } from "next/server";
import { z } from "zod";

import { noStoreJson } from "@/lib/apiSecurity";
import { logApiError } from "@/lib/secureLogger";
import { renderCombinedPdf, renderCvPdf } from "@/lib/cv/pdf";
import { cvDocumentSchema } from "@/lib/cv/schema";
import {
  CV_RENDER_SIGNATURE_HEADER,
  CV_RENDER_TIMESTAMP_HEADER,
  renderSecret,
  verifyCvRender,
} from "@/lib/cv/render-signature";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A CV document is tens of kilobytes. */
const MAX_BODY_BYTES = 128 * 1024;

const bodySchema = z
  .object({
    kind: z.enum(["cv", "combined"]).default("cv"),
    cv: cvDocumentSchema,
  })
  .strict();

/**
 * Renders a builder CV for RecOS (30 November 2026). The candidate saves the CV
 * from /cv-gen once signed in; RecOS files it on his profile and calls here for
 * the PDF, so the templates stay in one place. Only a call signed with
 * CV_BUILDER_RENDER_SECRET, and no older than five minutes, is answered.
 * Nothing is stored, mailed or logged about the person: the PDF goes back in
 * the answer and nowhere else.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text().catch(() => "");
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return noStoreJson({ success: false, error: "Too large." }, { status: 413 });
  }

  const signed = verifyCvRender(renderSecret(), {
    timestamp: request.headers.get(CV_RENDER_TIMESTAMP_HEADER),
    signature: request.headers.get(CV_RENDER_SIGNATURE_HEADER),
    body: raw,
  });
  if (!signed) return noStoreJson({ success: false, error: "Forbidden." }, { status: 403 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return noStoreJson({ success: false, error: "Invalid body." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return noStoreJson({ success: false, error: "Invalid CV.", code: "invalid_cv" }, { status: 422 });

  try {
    const pdf = parsed.data.kind === "combined" ? await renderCombinedPdf(parsed.data.cv) : await renderCvPdf(parsed.data.cv);
    return new Response(Buffer.from(pdf.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${pdf.fileName}"`,
        "Content-Length": String(pdf.bytes.byteLength),
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
      },
    });
  } catch (error) {
    logApiError("cv/render-internal", error);
    return noStoreJson({ success: false, error: "Could not build the PDF." }, { status: 500 });
  }
}
