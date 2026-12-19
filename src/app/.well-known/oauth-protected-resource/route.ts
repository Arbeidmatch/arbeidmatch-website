import type { NextRequest } from "next/server";

import { aiJson, metadata, preflight } from "@/lib/annonse/ai/http";
import { siteOrigin } from "@/lib/annonse/ai/oauth";

export const dynamic = "force-dynamic";

/** Where an assistant learns how to connect to arbeidmatch.no/mcp (RFC 9728). */
export function GET(request: NextRequest) {
  return aiJson(metadata(siteOrigin(request)).resource);
}
export const OPTIONS = preflight;
