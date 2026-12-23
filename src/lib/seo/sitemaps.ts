import type { MetadataRoute } from "next";

import { PREMIUM_ARTICLE_SLUGS } from "@/lib/premium/articleSlugs";
import { facetPath, getBoard, jobsForFacet, listFacets, type Facet } from "@/lib/jobs-facets";
import { jobUrl, type PublicJob } from "@/lib/jobs-fetch";
import { fetchMarketJobs } from "@/lib/market-jobs/fetch";
import { fetchPayCheck } from "@/lib/pay/fetch";
import { tradeSlug } from "@/lib/pay/pure";
import type { PayPayload } from "@/lib/pay/types";
import { marketJobPath, marketSitemapPaths } from "@/lib/market-jobs/pure";
import { SITE_POLICIES } from "@/lib/sitePolicies";

export const SITE = "https://www.arbeidmatch.no";

/**
 * ORDER 713: the sitemap split by kind, so Search Console reports each on its
 * own line and a job that closes is visibly gone from the jobs file the same
 * request. /sitemap.xml is the index of the four; robots.txt names only it.
 */
export const SITEMAP_KINDS = ["jobs", "trades", "towns", "pages"] as const;
export type SitemapKind = (typeof SITEMAP_KINDS)[number];

export type SitemapEntry = MetadataRoute.Sitemap[number];

export function isSitemapKind(value: string): value is SitemapKind {
  return (SITEMAP_KINDS as readonly string[]).includes(value);
}

/** lastmod for homepage + primary commercial URLs */
const primaryLastMod = new Date("2026-09-15T07:00:00.000Z");
const stableLastMod = new Date("2026-01-15T12:00:00.000Z");

/** The date a posting went up: published first, created when it was never published. Null when neither parses. */
export function postedDate(job: Pick<PublicJob, "published_at" | "created_at">): Date | null {
  const raw = job.published_at ?? job.created_at;
  const t = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(t) ? new Date(t) : null;
}

/** The newest posting on a list page is the day that page last changed. */
function newestOf(jobs: PublicJob[]): Date | undefined {
  let best: Date | undefined;
  for (const job of jobs) {
    const d = postedDate(job);
    if (d && (!best || d > best)) best = d;
  }
  return best;
}

/**
 * The own adverts and the open market jobs, each with the day it was posted.
 *
 * The board and the market list come from the ATS, which answers only open
 * postings: a job that closes is not in its answer, so it leaves this file on
 * the next request (the sitemap is built per request, never at deploy, because
 * the Vercel build cannot reach the ATS).
 */
export function jobEntries(own: PublicJob[], market: { path: string; postedAt: string | null }[]): SitemapEntry[] {
  const ownEntries = own.flatMap((job) => {
    const href = jobUrl(job);
    if (!href) return [];
    const lastModified = postedDate(job) ?? undefined;
    return [{ url: href.startsWith("http") ? href : `${SITE}${href}`, lastModified, changeFrequency: "daily" as const, priority: 0.9 }];
  });
  const marketEntries = market.map(({ path, postedAt }) => {
    const t = postedAt ? Date.parse(postedAt) : NaN;
    return { url: `${SITE}${path}`, lastModified: Number.isFinite(t) ? new Date(t) : undefined, changeFrequency: "daily" as const, priority: 0.8 };
  });
  return [...ownEntries, ...marketEntries];
}

/** The trade pages (trade, trade in a town, industry) or the town pages, each dated by its newest posting. */
export function facetEntries(facets: Facet[], jobs: PublicJob[], kind: "trades" | "towns"): SitemapEntry[] {
  return facets
    .filter((f) => (kind === "towns" ? f.kind === "town" : f.kind !== "town"))
    .map((facet) => ({
      url: `${SITE}${facetPath(facet)}`,
      lastModified: newestOf(jobsForFacet(jobs, facet)),
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));
}

/** Everything that is not a job or a job list: written by hand, dated by its last real change. */
export function pageEntries(boardNewest?: Date): SitemapEntry[] {
  return [
    { url: `${SITE}/`, lastModified: primaryLastMod, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/jobs`, lastModified: boardNewest ?? primaryLastMod, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE}/recos`, lastModified: new Date("2026-09-27"), changeFrequency: "monthly", priority: 0.8 },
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
    ].map((path) => ({ url: `${SITE}${path}`, lastModified: primaryLastMod, changeFrequency: "monthly" as const, priority: 0.9 })),
    // /prosjekter is not listed: it is reached by the link the owner sends, and is noindex (17 October 2026).
    ...["/about", "/contact"].map((path) => ({ url: `${SITE}${path}`, lastModified: primaryLastMod, changeFrequency: "monthly" as const, priority: 0.7 })),
    // ORDER 713: the candidate help pages, linked from every page and missing from the file until now.
    ...["/for-candidates/questions", "/for-candidates/support"].map((path) => ({
      url: `${SITE}${path}`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    // Location landing pages (0.8, monthly)
    ...["/bemanningsbyrå-trondheim", "/bemanningsbyrå-bergen", "/bemanningsbyrå-stavanger", "/bemanningsbyrå-kristiansand"].map((path) => ({
      // Encoded: an address with å, written raw, is one Google asks to be escaped.
      url: `${SITE}${encodeURI(path)}`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    // ORDER 1310: the source pages an agency's AI assistant reads, Norwegian and English.
    ...["/ai/agencies", "/ai/agencies/en"].map((path) => ({ url: `${SITE}${path}`, lastModified: primaryLastMod, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${SITE}/welding-specialists`, lastModified: new Date("2026-04-19"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/electricians-norway`, lastModified: new Date("2026-04-19"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/blog/ansette-utenlandske-arbeidere-lovlig`, lastModified: primaryLastMod, changeFrequency: "monthly", priority: 0.68 },
    // ORDER 295, stage 5: the Life in Norway guides, at their own addresses (the old /premium ones redirect here).
    { url: `${SITE}/for-candidates/life-in-norway`, lastModified: primaryLastMod, changeFrequency: "weekly", priority: 0.75 },
    ...PREMIUM_ARTICLE_SLUGS.map((slug) => ({
      url: `${SITE}/for-candidates/life-in-norway/${slug}`,
      lastModified: primaryLastMod,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...["/privacy", "/terms", "/cookies", "/dpa"].map((path) => ({ url: `${SITE}${path}`, lastModified: stableLastMod, changeFrequency: "yearly" as const, priority: 0.5 })),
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

/**
 * ORDER 1126: the pay check and each trade it offers, listed only while the
 * visitors' read of it answers as public (the same test the page's robots use).
 */
export function payCheckEntries(payload: PayPayload | null): SitemapEntry[] {
  if (!payload || payload.privateTest !== false || payload.trades.length === 0) return [];
  return [
    { url: `${SITE}/info-salary`, changeFrequency: "weekly" as const, priority: 0.8 },
    ...payload.trades.map((t) => ({ url: `${SITE}/info-salary/${tradeSlug(t.key)}`, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}

/**
 * One kind's entries, read live. Never fatal: a sitemap that cannot reach the
 * ATS still answers with what it has rather than 500 and take the file out of
 * use; for the jobs and list files that is an empty list.
 */
export async function sitemapEntries(kind: SitemapKind): Promise<SitemapEntry[]> {
  if (kind === "jobs") {
    const [own, market] = await Promise.all([
      getBoard()
        .then((b) => b?.jobs ?? [])
        .catch(() => [] as PublicJob[]),
      // ORDER 654: the open market jobs as an anonymous visitor sees them (no preview token).
      fetchMarketJobs(null)
        .then((list) => {
          const posted = new Map(list.jobs.map((j) => [marketJobPath(j.id), j.postedAt]));
          return marketSitemapPaths(list).map((path) => ({ path, postedAt: posted.get(path) ?? null }));
        })
        .catch(() => []),
    ]);
    return jobEntries(own, market);
  }
  if (kind === "trades" || kind === "towns") {
    const [facets, jobs] = await Promise.all([listFacets().catch(() => [] as Facet[]), getBoard().then((b) => b?.jobs ?? []).catch(() => [] as PublicJob[])]);
    return facetEntries(facets, jobs, kind);
  }
  const [newest, pay] = await Promise.all([
    getBoard()
      .then((b) => newestOf(b?.jobs ?? []))
      .catch(() => undefined),
    fetchPayCheck(null, 300).catch(() => null),
  ]);
  return [...pageEntries(newest), ...payCheckEntries(pay)];
}

/** Every kind together, in the order of the index. */
export async function allSitemapEntries(): Promise<SitemapEntry[]> {
  const parts = await Promise.all(SITEMAP_KINDS.map((k) => sitemapEntries(k)));
  return parts.flat();
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const iso = (d: SitemapEntry["lastModified"]) => {
  if (d == null) return null;
  const date = d instanceof Date ? d : new Date(d);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};

/** The <urlset> for one kind. */
export function urlsetXml(entries: SitemapEntry[]): string {
  const rows = entries.map((e) => {
    const lastmod = iso(e.lastModified);
    return [
      "<url>",
      `<loc>${esc(e.url)}</loc>`,
      lastmod ? `<lastmod>${lastmod}</lastmod>` : "",
      e.changeFrequency ? `<changefreq>${e.changeFrequency}</changefreq>` : "",
      e.priority != null ? `<priority>${e.priority}</priority>` : "",
      "</url>",
    ].join("");
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}

/** The <sitemapindex> naming the four files, each dated by its newest entry. */
export function sitemapIndexXml(parts: { kind: SitemapKind; entries: SitemapEntry[] }[]): string {
  const now = new Date().toISOString();
  const rows = parts.map(({ kind, entries }) => {
    // The jobs file changes when a job closes too, which no posting date shows: it is dated by the request.
    if (kind === "jobs") return `<sitemap><loc>${SITE}/sitemaps/jobs.xml</loc><lastmod>${now}</lastmod></sitemap>`;
    const newest = entries
      .map((e) => iso(e.lastModified))
      .filter((v): v is string => Boolean(v))
      .sort()
      .pop();
    return `<sitemap><loc>${SITE}/sitemaps/${kind}.xml</loc>${newest ? `<lastmod>${newest}</lastmod>` : ""}</sitemap>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</sitemapindex>\n`;
}

export const XML_HEADERS = {
  "content-type": "application/xml; charset=utf-8",
  // A crawler reads it a few times a day; five minutes at the edge spares the ATS without keeping a closed job listed.
  "cache-control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
};
