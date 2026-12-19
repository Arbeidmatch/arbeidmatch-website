import type { NextRequest } from "next/server";

import { aiJson, preflight } from "@/lib/annonse/ai/http";
import { revokeToken } from "@/lib/annonse/ai/oauth";

export const dynamic = "force-dynamic";

/** RFC 7009: the token stops; the answer is the same whether it existed or not. */
export async function POST(request: NextRequest) {
  const p = new URLSearchParams((await request.text()).slice(0, 4096));
  await revokeToken(String(p.get("token") ?? ""));
  return aiJson({});
}
export const OPTIONS = preflight;
