import type { MetadataRoute } from "next";

import { PREMIUM_ARTICLE_SLUGS } from "@/lib/premium/articleSlugs";
import { facetPath, getBoard, listFacets } from "@/lib/jobs-facets";
import { jobUrl } from "@/lib/jobs-fetch";
import { fetchMarketJobs } from "@/lib/market-jobs/fetch";
import { marketSitemapPaths } from "@/lib/market-jobs/pure";
import { SITE_POLICIES } from "@/lib/sitePolicies";

const SITE = "https://www.arbeidmatch.no";

/**
 * Built when it is asked for, not when the site is deployed.
 *
 * The job pages come from the live board, and the Vercel build cannot reach the
 * ATS, so a sitemap generated at build time contains none of them, for ever.
 * That is not hypothetical: the first two deploys of these pages shipped a
 * sitemap with one job line in it and nineteen pages missing.
 *
 * A sitemap is fetched by a crawler a few times a day, so rendering it per
 * request costs nothing worth counting.
 */
export const dynamic = "force-dynamic";

/** lastmod for homepage + primary commercial URLs (task spec: “today”) */
const primaryLastMod = new Date("2026-09-15T07:00:00.000Z");
const stableLastMod = new Date("2026-01-15T12:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  /**
   * The job pages, from the live board.
   *
   * Not a hand-written list: the set changes every time a posting opens or
   * closes, and a sitemap naming a page that has since 404'd is worse than one
   * that names fewer. `listFacets` only returns combinations that currently
   * hold adverts, which is the same list the routes are generated from.
   *
   * Never fatal. A sitemap that cannot reach the ATS still has to answer, with
   * everything else in it, rather than 500 and take the whole file out of use.
   */
  const jobPages = await listFacets()
    .then((facets) =>
      facets.map((facet) => ({
        url: `${SITE}${facetPath(facet)}`,
        lastModified: new Date(),
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
    )
    .catch(() => []);

  /**
   * The adverts themselves, one page each.
   *
   * Added 3 September 2026, the day the job page moved off the ATS and onto
   * this site. Until then the only job addresses here were the trade and town
   * lists, and the advert a person actually reads lived on ats.arbeidmatch.no,
   * which is now closed to search entirely. Without these lines Google for Jobs
   * has nothing of ours to read, which was the whole point of the front page.
   *
   * Highest priority on the board, because a posting is the thing somebody
   * searches for; the lists exist to lead to it. Never fatal, for the same
   * reason as the lists above.
   */
  const advertPages = await getBoard()
    .then(({ jobs }) =>
      jobs
        .map((job) => jobUrl(job))
        .filter((href): href is string => Boolean(href))
        .map((href) => ({
          url: `${SITE}${href}`,
          lastModified: new Date(),
          changeFrequency: "daily" as const,
          priority: 0.9,
        })),
    )
    .catch(() => []);

  /**
   * ORDER 654: the open market jobs, as an anonymous visitor sees them (no
   * preview token). The ATS answers with none while the Go public switch is
   * off, and a closed job is not in its list, so a job that closes leaves the
   * sitemap on the next request.
   */
  const marketPages = await fetchMarketJobs(null)
    .then((list) =>
      marketSitemapPaths(list).map((path) => ({
        url: `${SITE}${path}`,
        lastModified: new Date(),
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
    )
    .catch(() => []);

  return [
    ...advertPages,
    ...marketPages,
    { url: `${SITE}/recos`, lastModified: new Date("2026-09-27"), changeFrequency: "monthly", priority: 0.8 },
    {
      url: `${SITE}/jobs`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...jobPages,
    {
      url: `${SITE}/`,
      lastModified: primaryLastMod,
      changeFrequency: "weekly",
      priority: 1,
    },
    // Service / conversion pages (0.9, monthly)
    ...[
      "/for-employers",
      "/for-candidates",
      "/newsletter",
      "/for-staffing-agencies",
      "/recruiter-network",
      "/bemanning-bygg-anlegg",
      "/bemanning-logistikk",
      "/bemanning-industri",
      "/bemanning-renhold",
      "/bemanning-horeca",
    ].map((path) => ({
      url: `${SITE}${path}`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
    // /prosjekter is not listed: it is reached by the link the owner sends, and is noindex (17 October 2026).
    ...["/about", "/contact"].map((path) => ({
      url: `${SITE}${path}`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    // Location landing pages (0.8, monthly)
    ...[
      "/bemanningsbyrå-trondheim",
      "/bemanningsbyrå-bergen",
      "/bemanningsbyrå-stavanger",
      "/bemanningsbyrå-kristiansand",
    ].map((path) => ({
      // Encoded: an address with å, written raw, is one Google asks to be escaped.
      url: `${SITE}${encodeURI(path)}`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${SITE}/welding-specialists`,
      lastModified: new Date("2026-04-19"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE}/electricians-norway`,
      lastModified: new Date("2026-04-19"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE}/blog/ansette-utenlandske-arbeidere-lovlig`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly",
      priority: 0.68,
    },
    // ORDER 295, stage 5: the Life in Norway guides, at their own addresses (the old /premium ones redirect here).
    {
      url: `${SITE}/for-candidates/life-in-norway`,
      lastModified: primaryLastMod,
      changeFrequency: "weekly",
      priority: 0.75,
    },
    ...PREMIUM_ARTICLE_SLUGS.map((slug) => ({
      url: `${SITE}/for-candidates/life-in-norway/${slug}`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    {
      url: `${SITE}/privacy`,
      lastModified: stableLastMod,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${SITE}/terms`,
      lastModified: stableLastMod,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${SITE}/cookies`,
      lastModified: stableLastMod,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${SITE}/dpa`,
      lastModified: stableLastMod,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    // ORDER 424: the legal hub and the policies written on this site, dated by their own last change.
    { url: `${SITE}/legal`, lastModified: new Date("2026-11-23"), changeFrequency: "yearly", priority: 0.5 },
    ...Object.values(SITE_POLICIES).map((p) => ({
      url: `${SITE}${p.path}`,
      lastModified: new Date(p.updated),
      changeFrequency: "yearly" as const,
      priority: 0.5,
    })),
  ];
}
