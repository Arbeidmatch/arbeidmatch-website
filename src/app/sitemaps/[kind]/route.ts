import { XML_HEADERS, isSitemapKind, sitemapEntries, urlsetXml } from "@/lib/seo/sitemaps";

/** ORDER 713: one kind's sitemap, /sitemaps/jobs.xml and its three siblings, built per request. */
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }): Promise<Response> {
  const { kind: file } = await params;
  const kind = file.replace(/\.xml$/, "");
  if (!file.endsWith(".xml") || !isSitemapKind(kind)) return new Response("Not found", { status: 404 });
  return new Response(urlsetXml(await sitemapEntries(kind)), { headers: XML_HEADERS });
}
