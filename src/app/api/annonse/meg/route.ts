import { NextRequest } from "next/server";

import { sessionAccount } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";

export const dynamic = "force-dynamic";

/** Whether the advert form's session cookie still signs a firm in, after a reload. */
export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-meg", 120, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ signedIn: false }, { status: 429 });
  return noStoreJson({ signedIn: Boolean(await sessionAccount(request)) });
}
