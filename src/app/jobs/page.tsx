import type { Metadata } from "next";

import { DEFAULT_OG_IMAGE } from "@/lib/nbPageMetadata";
import { JobsListing } from "@/components/jobs/JobsListing";
import { facetHrefsOf, facetLabel, facetPath, getBoard, jobsForFacet, listFacets } from "@/lib/jobs-facets";
import { fetchMarketJobs, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { filtersHref, parseFilters } from "@/lib/market-jobs/filters";
import { buildJobList } from "@/lib/market-jobs/job-list";
import { LIST_TEXTS, parseMarketLang, type MarketLang } from "@/lib/market-jobs/i18n";
import { GlimtGate } from "@/components/glimt/GlimtGate";
import { glimtJobOf, glimtPayFacts } from "@/lib/glimt/feed-server";
import { glimtFeedJobs } from "@/lib/glimt/public-advert";
import { GLIMT_CARD_DEFAULTS } from "@/lib/glimt/rules";
import { fetchPayCheck } from "@/lib/pay/fetch";

/**
 * Every open job, and the way into the pages that answer a narrower question.
 *
 * IT IS INDEXABLE NOW, and that is a correction rather than a new decision. The
 * page carried `noindex` from the months when the board was gated and not
 * public. Since 2 September the front page IS the board, listed publicly with
 * JobPosting markup on it, so this page was showing the same adverts as the
 * home page while telling search engines to ignore it: two surfaces, one list,
 * opposite instructions. The gate itself came off on 6 August.
 *
 * The trade and town pages under /jobs are where the traffic actually comes
 * from, and every one of them is reachable from here. The ATS still keeps the
 * board's data, the apply form and the consent; this page reads the public API
 * and hands the visitor to the ATS job page, exactly as before.
 */

/**
 * Rendered per request, with the upstream call cached for JOB_CACHE_SECONDS
 * (15 seconds, src/lib/jobs-fetch.ts). ORDER 1067 settled the number: fifteen
 * seconds is his own choice of 3 September 2026 (a job saved in the ATS shows on
 * the next refresh), and the ATS also drops the tags when a job is saved. The
 * five minutes below belong to /jobs/index.json and /jobs/glimt.json at the CDN.
 *
 * ORDER 711 asked for this page to be served from a five-minute cache and it
 * stays per request, for two reasons the framework decides: the first screen
 * is the list for the address's filters (a shared link must open on the same
 * list), and reading the query makes a page dynamic; and a member of staff's
 * preview cookie decides whether market jobs are on it. What made a filter
 * press slow is gone instead: the page loads /jobs/index.json once (cached at
 * the CDN) and every later press is worked out in the browser.
 *
 * NOT ISR, and the reason is measured. The Vercel build cannot reach
 * ats.arbeidmatch.no: every board read during a build fails, so a statically
 * generated page bakes in "the job list could not be loaded" and serves it to
 * the first visitor after every single deploy, until a revalidation replaces
 * it. That is what the first deploy of the front page did, and it was mistaken
 * for the ATS being mid-deploy.
 *
 * Rendering per request costs little upstream, because `fetchPublicJobs`
 * caches the ATS response for JOB_CACHE_SECONDS: many requests, one call.
 * What it buys is that a page about open jobs is never
 * served saying it has none.
 */
export const dynamic = "force-dynamic";

/**
 * ORDER 688: the title and description name the kind of work in the chosen
 * language and never a count "in Norway"; the address stays the one canonical
 * English page. Each description is under 160 characters, so a search result
 * shows it whole.
 */
const OG_LOCALE: Record<MarketLang, string> = { en: "en_US", no: "nb_NO", ro: "ro_RO" };

/**
 * ORDER 689: a filtered list is not a new page for search engines; every
 * address of it names the unfiltered list as canonical.
 */
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }): Promise<Metadata> {
  const lang = parseMarketLang((await searchParams).lang);
  const { metaTitle: title, metaDescription: description } = LIST_TEXTS[lang];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://www.arbeidmatch.no/jobs" },
    openGraph: { title, description, url: "https://www.arbeidmatch.no/jobs", locale: OG_LOCALE[lang], images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { jobs, totalOpen, ok, glimt } = await getBoard();
  const token = await previewTokenFromCookies();
  // ORDER 820: Glimt draws these same jobs on a phone; the pay check's figures feed its Good to know card.
  // DEV-SBY7V8: read with the visitor's own preview cookie, as /pay reads it, so Glimt offers Check my pay
  // exactly where /pay answers (a staff preview while the switch is off, everyone after).
  const payCheck = glimt ? await fetchPayCheck(token) : null;
  const facets = await listFacets();
  const params = await searchParams;
  // ORDER 689: every choice is read from the address; ?search=, ?location= and
  // ?english=1 keep working as the word search, the place search and "English works".
  const state = parseFilters(params);
  // ORDER 514: the market jobs, read per request with this visitor's own preview
  // cookie and never cached. Without a staff preview the ATS returns none, so a
  // visitor sees exactly our own list while the Go public switch is off.
  const market = await fetchMarketJobs(token);
  // EN | NO | RO (rule 7) only where market jobs are on the list: a staff preview
  // today, everyone after Go public. Until then a visitor's /jobs is exactly the
  // English page it was, whatever ?lang= says.
  const withMarket = market.jobs.length > 0;
  const lang: MarketLang = withMarket ? parseMarketLang(params.lang) : "en";
  const langParam = lang === "en" ? null : lang;
  const t = LIST_TEXTS[lang];
  const list = buildJobList(jobs, market.jobs, state, lang);
  const listPath = filtersHref("/jobs", state);

  // Only lists that have something in them. A link leading to an empty page is
  // worse than no link, and the facet list is computed from the live board so
  // this cannot drift out of step with what is open.
  const related = facets
    .map((f) => ({
      href: facetPath(f),
      label: facetLabel(f),
      count: jobsForFacet(jobs, f).length,
    }))
    .filter((f) => f.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 16);

  return (
    <>
    {glimt ? (
      <GlimtGate
        /* ORDER 860: our own jobs first, then the public adverts the list shows, so the counter counts both. */
        count={glimtFeedJobs(jobs.map(glimtJobOf), market.jobs, glimt.trades ?? []).length}
        /* ORDER 1067: the jobs themselves are loaded when Glimt opens, from the same functions (src/app/jobs/glimt.json). */
        jobsUrl={token ? "/jobs/glimt.json?preview=1" : "/jobs/glimt.json"}
        phoneView={glimt.phone_view}
        cards={glimt.cards ?? GLIMT_CARD_DEFAULTS}
        trades={glimt.trades ?? []}
        pay={glimtPayFacts(payCheck)}
        signInHref="/candidate-login"
      />
    ) : null}
    <JobsListing
      ok={ok}
      heading={t.headline}
      /* ORDER 688: the live count in the small line under the headline, never in it. */
      subline={ok && totalOpen + market.jobs.length > 0 ? t.openToday(totalOpen + market.jobs.length) : undefined}
      lede={t.lede}
      related={related}
      signup
      marketPrivateTest={market.privateTest}
      staffPictures={market.staff}
      lang={lang}
      langSwitchPath={withMarket ? listPath : undefined}
      list={list}
      state={state}
      path="/jobs"
      langParam={langParam}
      withMarket={withMarket}
      // His report, 8 December 2026 ("cand dau pe go public nu mi apar joburile publice"): the index is
      // kept five minutes at the edge, so right after Go public the copy without market jobs replaced the
      // server's list. A page rendered with market jobs asks for its own address, never that copy.
      indexUrl={token ? "/jobs/index.json?preview=1" : withMarket ? "/jobs/index.json?m=1" : "/jobs/index.json"}
      facetHrefs={facetHrefsOf(facets)}
      /* ORDER 693: the frozen test photo on a private test list only (JobsListing also requires marketPrivateTest). */
      testPhoto={params.testphoto === "1"}
    />
    </>
  );
}
