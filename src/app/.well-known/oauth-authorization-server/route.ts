import type { NextRequest } from "next/server";

import { aiJson, metadata, preflight } from "@/lib/annonse/ai/http";
import { siteOrigin } from "@/lib/annonse/ai/oauth";

export const dynamic = "force-dynamic";

/** The OAuth server of the assistant connection (RFC 8414). */
export function GET(request: NextRequest) {
  return aiJson(metadata(siteOrigin(request)).server);
}
export const OPTIONS = preflight;
