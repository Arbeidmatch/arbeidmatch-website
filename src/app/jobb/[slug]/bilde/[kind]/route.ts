import { NextRequest, NextResponse } from "next/server";

import { fetchFirmAdvert } from "@/lib/firm-adverts/board";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string; kind: string }> };

/**
 * The logo or photo of a live firm advert, from the private bucket. Served only
 * for an advert the public view shows, so a picture of a draft, a test firm or
 * an advert that ended is never reachable.
 */
export async function GET(_request: NextRequest, { params }: Props) {
  const { slug, kind } = await params;
  if (kind !== "logo" && kind !== "photo") return new NextResponse(null, { status: 404 });
  const advert = await fetchFirmAdvert(slug);
  const path = kind === "logo" ? advert?.content.logoPath : advert?.content.photoPath;
  if (!advert || !path) return new NextResponse(null, { status: 404 });
  const admin = getSupabaseAdminClient();
  if (!admin) return new NextResponse(null, { status: 503 });
  const { data, error } = await admin.storage.from("jobbos-advert-media").download(path);
  if (error || !data) return new NextResponse(null, { status: 404 });
  const type = /\.png$/i.test(path) ? "image/png" : /\.webp$/i.test(path) ? "image/webp" : "image/jpeg";
  return new NextResponse(await data.arrayBuffer(), {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=300, s-maxage=3600", "X-Content-Type-Options": "nosniff" },
  });
}
