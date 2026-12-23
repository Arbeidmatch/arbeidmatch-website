import { NextRequest, NextResponse } from "next/server";

import { getRateLimitResult } from "@/lib/apiSecurity";
import { mapImageUrl } from "@/lib/market-jobs/pure";

export const runtime = "nodejs";

/**
 * ORDER 1285, DO 7: the map picture of a job page, from our own host. The server asks Kartverket's public map
 * service for the picture once and the CDN keeps it, so a visitor's browser makes no request to a map host;
 * "Open in maps" goes to the external map only when it is pressed. Only points in Scandinavia, rounded to three
 * decimals, so the route cannot be used to fetch anything else.
 */
const DAY = 24 * 60 * 60;

export async function GET(request: NextRequest) {
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  const lon = Number(request.nextUrl.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 54 || lat > 72 || lon < 3 || lon > 32) {
    return new NextResponse(null, { status: 400 });
  }
  const rate = getRateLimitResult(request, "job-map", 60, 10 * 60 * 1000);
  if (rate.limited) return new NextResponse(null, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  const point = { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 };
  try {
    const res = await fetch(mapImageUrl(point, 800, 450, 0.09), { signal: AbortSignal.timeout(8_000), next: { revalidate: 30 * DAY } });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return new NextResponse(null, { status: 502 });
    const body = await res.arrayBuffer();
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": type,
        "Cache-Control": `public, max-age=${7 * DAY}, s-maxage=${30 * DAY}, immutable`,
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
