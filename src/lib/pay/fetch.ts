import "server-only";

import { atsBaseUrl } from "@/lib/jobs-fetch";
import { PREVIEW_HEADER } from "@/lib/market-jobs/pure";
import type { PayPayload } from "./types";

/**
 * The pay check's one read (ORDER 697): GET /api/public/pay-check in RecOS.
 *
 * Per request and never cached here: while the owner's switch is off RecOS
 * answers only a staff preview (the x-market-preview token of the market jobs'
 * preview cookie) and 404 to everybody else, so a kept answer would hand a
 * preview to the next visitor. The request carries no answer of the visitor:
 * nothing typed on the page is ever sent.
 *
 * null for "not public", "the figures cannot be counted" and "RecOS did not
 * answer" alike; the page then answers 404, never a blank slip.
 */
export async function fetchPayCheck(token: string | null, keepSeconds?: number): Promise<PayPayload | null> {
  try {
    const res = await fetch(`${atsBaseUrl()}/api/public/pay-check`, {
      headers: token ? { [PREVIEW_HEADER]: token } : {},
      // ORDER 1067: kept with the visitors' copy of /jobs at the edge; never with a preview token.
      ...(keepSeconds && !token ? { next: { revalidate: keepSeconds } } : { cache: "no-store" as const }),
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<PayPayload> | null;
    if (!body || body.ok !== true || !Array.isArray(body.trades) || !body.tax || !(Number(body.monthHours) > 0)) return null;
    return body as PayPayload;
  } catch {
    return null;
  }
}
