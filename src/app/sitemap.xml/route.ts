import { SITEMAP_KINDS, XML_HEADERS, sitemapEntries, sitemapIndexXml } from "@/lib/seo/sitemaps";

/**
 * ORDER 713: /sitemap.xml is the index of the four sitemaps (jobs, trades,
 * towns, pages). The address stays the one robots.txt and Search Console
 * already know; each file it names is built live, like this one.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const parts = await Promise.all(SITEMAP_KINDS.map(async (kind) => ({ kind, entries: await sitemapEntries(kind) })));
  return new Response(sitemapIndexXml(parts), { headers: XML_HEADERS });
}
