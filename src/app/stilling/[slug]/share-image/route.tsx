import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { fetchPublicJob, jobCardImage } from "@/lib/jobs-fetch";
import { getBoard } from "@/lib/jobs-facets";
import { GlimtShareCard, SHARE_HEIGHT, SHARE_WIDTH, shareFonts, shareInputs } from "@/lib/share-picture/glimt-share";

/**
 * The 1200 x 630 picture a link card of /stilling/<slug> shows (ORDER 953), in
 * the Glimt look. The page puts ?v=<version> on the address, so a changed job is
 * a new address and the network may keep each one for a long time.
 */

const PUBLIC_CACHE = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

type Ctx = { params: Promise<{ slug: string }> };

async function photoData(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    // The renderer reads JPEG and PNG only.
    if (type !== "image/jpeg" && type !== "image/png") return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  const job = await fetchPublicJob(slug);
  if (!job) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

  const board = await getBoard().catch(() => null);
  const boardJob = board?.jobs.find((j) => j.public_slug === job.public_slug) ?? null;
  const inputs = shareInputs(job, boardJob);
  const photo = await photoData(inputs.photo);
  // Without its photo the picture is not the approved one: the square card picture stands in, uncached.
  if (!photo) return NextResponse.redirect(jobCardImage(job), { status: 307, headers: { "Cache-Control": "no-store" } });

  return new ImageResponse(<GlimtShareCard inputs={inputs} photoSrc={photo} />, {
    width: SHARE_WIDTH,
    height: SHARE_HEIGHT,
    fonts: await shareFonts(),
    headers: { "Cache-Control": PUBLIC_CACHE },
  });
}
