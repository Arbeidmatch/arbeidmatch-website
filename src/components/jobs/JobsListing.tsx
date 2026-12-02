import Link from "next/link";

import { JobPostingJsonLd } from "@/components/seo/JobPostingJsonLd";
import { atsBaseUrl, type PublicJob } from "@/lib/jobs-fetch";
import { signupPlacement } from "@/lib/jobs-signup-placement";
import { LIST_TEXTS, MARKET_LANG_TAG, MARKET_TEXTS, facetPillLabel, type ListTexts, type MarketLang } from "@/lib/market-jobs/i18n";
import { FILTER_TEXTS } from "@/lib/market-jobs/filter-texts";
import { filtersQuery, withChange, type FilterState } from "@/lib/market-jobs/filters";
import { newsletterHref, ownRow, type JobList } from "@/lib/market-jobs/job-list";
import { JobFilters } from "./JobFilters";
import { MarketJobCard } from "./MarketJobCard";
import { OwnJobCard } from "./OwnJobCard";
import { MarketLanguageSwitch } from "./MarketLanguageSwitch";

/**
 * The way in for somebody whose job is not on the board yet: the closing band
 * of the approved mockup (ORDER 295, stage 3). The profile and the alerts open
 * as sheets over the page; the profile sheet sends the same request the
 * /candidate-register page sends.
 */
function SignupBand({ t }: { t: ListTexts }) {
  return (
    <section className="sec" style={{ background: "var(--sage)" }} aria-labelledby="jobs-signup-heading">
      <div className="w close">
        <div>
          <h2 id="jobs-signup-heading" className="h3">
            {t.signupTitle}
          </h2>
          <p>{t.signupLead}</p>
        </div>
        <div className="close-acts">
          <button type="button" className="btn ghost" data-sheet="register">
            {t.createProfile}
          </button>
          <button type="button" className="btn gold" data-sheet="alerts">
            {t.chooseAlerts}
          </button>
        </div>
      </div>
    </section>
  );
}

/** One of our own jobs as a card (ORDER 711: drawn by OwnJobCard from its index row, as the browser draws it). */
export function JobCard({ job, lang = "en", staffPicture = false }: { job: PublicJob; lang?: MarketLang; staffPicture?: boolean }) {
  return <OwnJobCard job={ownRow(job)} lang={lang} staffPicture={staffPicture} ats={atsBaseUrl()} />;
}

type Pill = { href: string; label: string; count: number };

/**
 * One list of adverts, drawn the same way wherever it appears: /jobs and every
 * trade-and-town page under it. ORDER 689, from the mockup he approved: the
 * two search fields under the headline, the filter column on the left (a sheet
 * from the bottom on a phone), the count, the chosen filters as chips, the
 * sort, and the list a page at a time. Every choice is in the address, and the
 * list is rendered on the server for it. ORDER 711: with `indexUrl` the browser
 * then filters in place and only rewrites the address. The markup travels with the list: a
 * page listing four carpenter adverts carries those four as JobPosting.
 */
export function JobsListing({
  ok,
  heading,
  subline,
  lede,
  related,
  signup = false,
  marketPrivateTest = false,
  staffPictures = false,
  lang = "en",
  langSwitchPath,
  list,
  state,
  path,
  langParam = null,
  withMarket = false,
  indexUrl,
  facetHrefs,
}: {
  ok: boolean;
  heading: string;
  /** ORDER 688: the small line under the headline with the live count ("96 open today. New ones are added every day."). */
  subline?: string;
  lede: string;
  /** The trade and town pages that also have adverts on them, linked under the list for search engines and people. Never a dead link. */
  related?: Pill[];
  /** Show the sign-up band, above or after the list by `signupPlacement`. */
  signup?: boolean;
  /** The ATS said this list is a private test: every market card says so. */
  marketPrivateTest?: boolean;
  /** A signed-in member of staff is looking: our cards offer Change picture (rule 16). */
  staffPictures?: boolean;
  /** The language of the frame, the market cards and our cards' fixed labels (rule 7). Our adverts keep their own words. */
  lang?: MarketLang;
  /** Where the EN | NO | RO switch points, with the list's own query; no switch without it. */
  langSwitchPath?: string;
  /** ORDER 689: this address's list, its page, and the filter column's options and facts. */
  list: JobList;
  state: FilterState;
  /** Where the search and the filters send the visitor. */
  path: string;
  /** The page's ?lang=, kept on every address. */
  langParam?: string | null;
  /** Market jobs are on the list (the grid lines up their rows). */
  withMarket?: boolean;
  /** ORDER 711: where the browser loads the whole list once to filter it in place; without it every choice is a new page. */
  indexUrl?: string;
  /** ORDER 711: the trade and town pages, keyed "trade:<slug>" and "town:<slug>": the option is a real link to its page for crawlers. */
  facetHrefs?: Record<string, string>;
}) {
  const t = LIST_TEXTS[lang];
  const ft = FILTER_TEXTS[lang];
  const entries = list.entries;
  const ownOnPage = entries.flatMap((e) => (e.kind === "own" ? [e.job] : []));
  const placement = signup ? signupPlacement(list.shown) : null;
  // The search forms keep every other choice; a new search starts on the first page.
  const keep = [...filtersQuery(withChange(state, { q: "", where: "" }), { lang: langParam }).entries()];
  return (
    <main className="ams page" lang={MARKET_LANG_TAG[lang]}>
      <JobPostingJsonLd jobs={ownOnPage} />

      <section className="dark band">
        <div className="w">
          {langSwitchPath ? (
            <div className="mj-top">
              <span className="eb">{MARKET_TEXTS[lang].openJobs}</span>
              <MarketLanguageSwitch path={langSwitchPath} current={lang} />
            </div>
          ) : (
            <span className="eb">{MARKET_TEXTS[lang].openJobs}</span>
          )}
          <h1>{heading}</h1>
          {subline ? <p className="jl-count">{subline}</p> : null}
          <p className="lede" style={{ maxWidth: 640 }}>
            {lede}
          </p>
          <form className="jf-search jf-desk" action={path} method="get" role="search">
            <input className="jf-inp" type="search" name="q" defaultValue={state.q} placeholder={ft.searchWord} aria-label={ft.searchWordLabel} />
            <input className="jf-inp" type="search" name="where" defaultValue={state.where} placeholder={ft.searchWhere} aria-label={ft.searchWhere} />
            {keep.map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <button className="btn gold" type="submit">
              {ft.search}
            </button>
          </form>
          <form className="jf-search jf-phone" action={path} method="get" role="search">
            <input className="jf-inp" type="search" name="q" defaultValue={[state.q, state.where].filter(Boolean).join(" ")} placeholder={ft.phoneSearch} aria-label={ft.phoneSearch} enterKeyHint="search" />
            {keep.map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
          </form>
        </div>
      </section>

      {placement === "above" ? <SignupBand t={t} /> : null}

      <section className="sec jf-sec">
        <div className="w">
          {/* An empty board and an unreachable ATS look identical to a visitor,
              and they are not the same thing to whoever has to fix it. */}
          {!ok && !withMarket ? (
            <p className="jl-note">{t.couldNotLoad}</p>
          ) : (
            <JobFilters
              lang={lang}
              path={path}
              langParam={langParam}
              state={state}
              facts={list.facts}
              options={list.options}
              shown={list.shown}
              page={list.page}
              pages={list.pages}
              emailHref={newsletterHref(state)}
              facetHrefs={facetHrefs}
              live={
                indexUrl
                  ? { url: indexUrl, ats: atsBaseUrl(), staffPictures, privateTest: marketPrivateTest, gridClass: withMarket ? "jgrid mjgrid" : "jgrid" }
                  : undefined
              }
            >
              {/* ORDER 688: with market cards in it, the grid lines up the cards of a row (site.css, .mjgrid). */}
              <div className={withMarket ? "jgrid mjgrid" : "jgrid"}>
                {entries.map((entry) =>
                  entry.kind === "own" ? (
                    <JobCard key={entry.job.id} job={entry.job} lang={lang} staffPicture={staffPictures} />
                  ) : (
                    <MarketJobCard key={entry.card.id} card={entry.card} privateTest={marketPrivateTest} lang={lang} />
                  ),
                )}
              </div>
            </JobFilters>
          )}

          {(related ?? []).length > 0 ? (
            <nav className="jl-more" aria-label={t.otherLists}>
              <h2 className="eb">{t.alsoOpen}</h2>
              <div className="pills">
                {(related ?? []).map((item) => (
                  <Link key={item.href} className="pill" href={item.href}>
                    {facetPillLabel(item.label, lang)} <b>{item.count}</b>
                  </Link>
                ))}
              </div>
            </nav>
          ) : null}
        </div>
      </section>

      {placement === "below" ? <SignupBand t={t} /> : null}
    </main>
  );
}
