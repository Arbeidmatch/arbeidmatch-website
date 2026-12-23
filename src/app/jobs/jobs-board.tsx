import type { Metadata } from "next";

import { DEFAULT_OG_IMAGE } from "@/lib/nbPageMetadata";
import { jobsFontClass } from "@/app/fonts/jobs-fonts";
import { JobsListing } from "@/components/jobs/JobsListing";
import { facetHrefsOf, facetLabel, facetPath, getBoard, jobsForFacet, listFacets } from "@/lib/jobs-facets";
import { fetchMarketJobs } from "@/lib/market-jobs/fetch";
import { filtersHref, parseFilters } from "@/lib/market-jobs/filters";
import { buildJobList } from "@/lib/market-jobs/job-list";
import { LIST_TEXTS, parseMarketLang, type MarketLang } from "@/lib/market-jobs/i18n";
import { GlimtGate } from "@/components/glimt/GlimtGate";
import { glimtJobOf, glimtPayFacts } from "@/lib/glimt/feed-server";
import { glimtFeedJobs } from "@/lib/glimt/public-advert";
import { GLIMT_CARD_DEFAULTS } from "@/lib/glimt/rules";
import { fetchPayCheck } from "@/lib/pay/fetch";

/**
 * The /jobs list, drawn by two routes (ORDER 1067): src/app/jobs/page.tsx for a visitor
 * carrying the staff preview cookie, per request and never kept, and src/app/jobs/edge
 * for everybody else, kept at the edge for five minutes (src/middleware.ts decides which).
 */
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
/** How long the visitors' copy of /jobs is kept (src/app/jobs/edge), and the reads it is drawn from. */
export const EDGE_KEEP_SECONDS = 300;

export function jobsMetadata(lang: MarketLang): Metadata {
  const { metaTitle: title, metaDescription: description } = LIST_TEXTS[lang];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "https://www.arbeidmatch.no/jobs" },
    openGraph: { title, description, url: "https://www.arbeidmatch.no/jobs", locale: OG_LOCALE[lang], images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

export async function JobsBoard({ params, token, cached }: { params: Record<string, string | string[] | undefined>; token: string | null; cached: boolean }) {
  // Start the independent market read while the board loads. The pay check needs Glimt.
  const keep = cached ? EDGE_KEEP_SECONDS : undefined;
  const marketRead = fetchMarketJobs(token, keep);
  const { jobs, totalOpen, ok, glimt, firmUnavailable } = await getBoard();
  // ORDER 1067: the copy kept at the edge is never one built without the ATS. A thrown error answers 500,
  // which the edge does not keep, and the next visitor tries again.
  if (cached && (!ok || firmUnavailable)) throw new Error("jobs board unavailable; not kept at the edge");
  // ORDER 820: Glimt draws these same jobs on a phone; the pay check's figures feed its Good to know card.
  // DEV-SBY7V8: read with the visitor's own preview cookie, as /info-salary reads it, so Glimt offers Check my pay
  // exactly where /info-salary answers (a staff preview while the switch is off, everyone after).
  const [market, payCheck, facets] = await Promise.all([
    marketRead,
    glimt ? fetchPayCheck(token, keep) : null,
    listFacets(),
  ]);
  // ORDER 689: every choice is read from the address; ?search=, ?location= and
  // ?english=1 keep working as the word search, the place search and "English works".
  const state = parseFilters(params);
  // The same rule as the board above: a list missing the market jobs is never kept for everybody;
  // a failed refresh leaves the last good copy in place.
  if (cached && !market.ok) throw new Error("market jobs unavailable; not kept at the edge");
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

  // ORDER 1284: the faces of the approved look B; a box that draws nothing of its own, so Glimt and the list lay out as before.
  return (
    <div className={jobsFontClass} style={{ display: "contents" }}>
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
      countryTitle
    />
    </div>
  );
}
