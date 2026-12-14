import type { Metadata } from "next";

import { DEFAULT_OG_IMAGE } from "@/lib/nbPageMetadata";
import { previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { LIST_TEXTS, parseMarketLang, type MarketLang } from "@/lib/market-jobs/i18n";
import { JobsBoard } from "./jobs-board";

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
 * ORDER 1067 (DO 8): only a visitor carrying the staff preview cookie reaches
 * this route. Everybody else is rewritten by src/middleware.ts to the same list
 * at src/app/jobs/edge, which the edge keeps five minutes per address and
 * refreshes in the background; the platform cannot key a cache on one cookie, so
 * the two kinds of visitor are told apart before the cache instead. A filter
 * press needs no new page either way: the page loads /jobs/index.json once
 * (cached at the CDN) and every later press is worked out in the browser.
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
  return <JobsBoard params={await searchParams} token={await previewTokenFromCookies()} cached={false} />;
}
