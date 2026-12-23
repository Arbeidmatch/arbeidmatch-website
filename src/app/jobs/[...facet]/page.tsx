import type { Metadata } from "next";

import { DEFAULT_OG_IMAGE } from "@/lib/nbPageMetadata";
import { notFound, redirect } from "next/navigation";
import { JobsListing } from "@/components/jobs/JobsListing";
import { jobsFontClass } from "@/app/fonts/jobs-fonts";
import { canonicalFacetPath, facetCopy, facetHrefsOf, facetLabel, facetPath, getBoard, jobsForFacet, listFacets, resolveFacet } from "@/lib/jobs-facets";
import { fetchMarketJobs, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { filtersHref, parseFilters, slugify } from "@/lib/market-jobs/filters";
import { buildJobList } from "@/lib/market-jobs/job-list";
import { parseMarketLang, type MarketLang } from "@/lib/market-jobs/i18n";


/**
 * A page for each question somebody types.
 *
 * `/jobs/carpenter`, `/jobs/bergen`, `/jobs/carpenter/bergen`. These are the
 * searches people actually run, and having a real page for each is how every
 * large board gets its traffic without paying for it.
 *
 * `dynamicParams = false` is the discipline that makes it honest: only
 * combinations that have adverts in them exist, and everything else is a 404
 * rather than an empty page. Generating a page per trade crossed with every
 * town would make four hundred addresses of which twelve have anything on them,
 * and thin pages cost a domain more than they earn it.
 *
 * The list therefore shrinks when work closes, which is right. The page was
 * only ever a claim that we had that work.
 */

/**
 * Rendered per request, with the upstream call cached for five minutes.
 *
 * NOT ISR, and the reason is measured. The Vercel build cannot reach
 * ats.arbeidmatch.no: every board read during a build fails, so a statically
 * generated page bakes in "the job list could not be loaded" and serves it to
 * the first visitor after every single deploy, until a revalidation replaces
 * it. That is what the first deploy of the front page did, and it was mistaken
 * for the ATS being mid-deploy.
 *
 * Rendering per request costs nothing extra upstream, because
 * `fetchPublicJobs(300)` caches the ATS response for five minutes: many
 * requests, one call. What it buys is that a page about open jobs is never
 * served saying it has none.
 */
export const dynamic = "force-dynamic";
/**
 * ON, deliberately, and it was off for one deploy.
 *
 * With it off the whole route depended on the build being able to read the
 * board: one refused request and `generateStaticParams` returned nothing, so
 * every trade and town page answered 404 while the build reported success.
 * That is exactly what happened on the first deploy.
 *
 * Nothing is lost by turning it on, because the thin-page guard was never here.
 * `resolveFacet` checks the segments against the live board on every render and
 * calls `notFound()` for anything that has no adverts in it, so a made-up
 * address is still a 404 - it is just a 404 decided by the data rather than by
 * whether a build succeeded three hours ago.
 */
export const dynamicParams = true;

export async function generateStaticParams() {
  const facets = await listFacets();
  return facets.map((f) => ({ facet: f.slug.split("/") }));
}

export async function generateMetadata({ params }: { params: Promise<{ facet: string[] }> }): Promise<Metadata> {
  const { facet: segments } = await params;
  const facet = await resolveFacet(segments);
  if (!facet) return { title: { absolute: "Open jobs | ArbeidMatch" } };

  const { jobs } = await getBoard();
  const copy = facetCopy(facet, jobsForFacet(jobs, facet).length);
  const url = `https://www.arbeidmatch.no${facetPath(facet)}`;

  return {
    // The copy already ends in "| ArbeidMatch"; absolute stops the layout adding it again.
    title: { absolute: copy.title },
    description: copy.description,
    alternates: { canonical: url },
    openGraph: { title: copy.title, description: copy.description, url, locale: "en_US", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: copy.title, description: copy.description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

export default async function FacetJobsPage({
  params,
  searchParams,
}: {
  params: Promise<{ facet: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { facet: segments } = await params;
  const facet = await resolveFacet(segments);
  if (!facet) {
    // A Norwegian trade word goes to the English page rather than nowhere.
    // /jobs/elektriker was a 404 on a Norwegian site until 3 September 2026.
    // A redirect and not a second page, so the two do not compete for the
    // search they both answer.
    const canonical = canonicalFacetPath(segments);
    if (canonical) {
      const target = canonical.slice("/jobs/".length).split("/");
      if (await resolveFacet(target)) redirect(canonical);
    }
    notFound();
  }

  const { jobs, ok } = await getBoard();
  const query = await searchParams;
  const mine = jobsForFacet(jobs, facet);

  // ORDER 689: the same filter column as /jobs, with this page's trade and town
  // already chosen. A trade or town page is the whole list with that choice, so
  // any change moves on to /jobs with the choices in the address; an industry
  // page is a list of its own (only our jobs carry an industry) and filters in place.
  const token = facet.kind === "industry" ? null : await previewTokenFromCookies();
  const market = facet.kind === "industry" ? { jobs: [], privateTest: false, staff: false, ok: true } : await fetchMarketJobs(token);
  const withMarket = market.jobs.length > 0;
  const lang: MarketLang = withMarket ? parseMarketLang(query.lang) : "en";
  const parsed = parseFilters(query);
  const state =
    facet.kind === "trade" || facet.kind === "town" || facet.kind === "trade-town"
      ? {
          ...parsed,
          trade: "trade" in facet && !parsed.trade.length ? [slugify(facet.trade)] : parsed.trade,
          town: "town" in facet && !parsed.town.length ? [slugify(facet.town)] : parsed.town,
        }
      : parsed;
  const base = facet.kind === "industry" ? mine : jobs;
  const list = buildJobList(base, market.jobs, state, lang);
  const path = facet.kind === "industry" ? facetPath(facet) : "/jobs";
  const copy = facetCopy(facet, list.shown);

  // Neighbours that actually have adverts on them, so nothing here links into
  // an empty page. Sorted biggest first and capped, because a wall of chips is
  // navigation nobody reads.
  const all = await listFacets();
  const related = all
    .filter((f) => f.slug !== facet.slug)
    .map((f) => ({
      href: facetPath(f),
      label: facetLabel(f),
      count: jobsForFacet(jobs, f).length,
    }))
    .filter((f) => f.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 10);

  return (
    <div className={jobsFontClass} style={{ display: "contents" }}>
      <JobsListing
        ok={ok}
        heading={copy.h1}
        subline={ok && list.shown > 0 ? copy.count : undefined}
        lede={copy.description}
        related={related}
        marketPrivateTest={market.privateTest}
        staffPictures={market.staff}
        lang={lang}
        langSwitchPath={withMarket ? filtersHref(facetPath(facet), parsed) : undefined}
        list={list}
        state={state}
        path={path}
        langParam={lang === "en" ? null : lang}
        withMarket={withMarket}
        // ORDER 711: a trade or town page filters in place like /jobs (it is the whole list with that choice);
        // an industry page is a list of its own and keeps its choices as page loads.
        indexUrl={facet.kind === "industry" ? undefined : token ? "/jobs/index.json?preview=1" : withMarket ? "/jobs/index.json?m=1" : "/jobs/index.json"}
        facetHrefs={facetHrefsOf(all)}
      />
    </div>
  );
}
