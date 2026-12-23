import Link from "next/link";

import { atsBaseUrl, type PublicJob } from "@/lib/jobs-fetch";
import { signupPlacement } from "@/lib/jobs-signup-placement";
import { LIST_TEXTS, MARKET_LANG_TAG, MARKET_TEXTS, facetPillLabel, type ListTexts, type MarketLang } from "@/lib/market-jobs/i18n";
import "./jobs-b.css";
import { type FilterState } from "@/lib/market-jobs/filters";
import { marketRow, newsletterHref, ownRow, type JobList } from "@/lib/market-jobs/job-list";
import { ListExitMemory } from "./JobBack";
import { JobFilters } from "./JobFilters";
import { OwnJobCard } from "./OwnJobCard";
import { MarketLanguageSwitch } from "./MarketLanguageSwitch";

/**
 * The way in for somebody whose job is not on the board yet: the closing band
 * of the approved mockup (ORDER 295, stage 3). The profile and the alerts open
 * as sheets over the page; the profile sheet sends the same request the
 * /candidate-register page sends.
 */
function SignupBand({ t }: { t: ListTexts }) {
  // ORDER 1284: the "Ready for the next job?" band of the approved look B: the alerts beside, the profile as the one gold action.
  return (
    <section className="jb-next" aria-labelledby="jobs-signup-heading">
      <div className="jb-wrap">
        <div>
          <h2 id="jobs-signup-heading">{t.signupTitle}</h2>
          <p>{t.signupLead}</p>
        </div>
        <div className="jb-acts">
          <button type="button" className="jb-btn ghost" data-sheet="alerts">
            {t.chooseAlerts}
          </button>
          <button type="button" className="jb-btn gold" data-sheet="register">
            {t.createProfile}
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
 * then filters in place and only rewrites the address. ORDER 713: no JobPosting
 * here; Google reads it only on the advert's own page, and a list carrying it is
 * against its rules for job markup.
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
  testPhoto = false,
  countryTitle = false,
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
  /** ORDER 693: the frozen test photo on the items of a private test list (staff preview with ?testphoto=1). */
  testPhoto?: boolean;
  /** ORDER 1284: /jobs itself: the title follows the country ("Jobs in Norway for skilled trades"); a facet page keeps its own heading. */
  countryTitle?: boolean;
}) {
  const t = LIST_TEXTS[lang];
  const entries = list.entries;
  const placement = signup ? signupPlacement(list.shown) : null;
  const langSwitch = langSwitchPath ? <MarketLanguageSwitch path={langSwitchPath} current={lang} /> : undefined;
  const relatedNav =
    (related ?? []).length > 0 ? (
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
    ) : null;
  const toRow = (e: (typeof entries)[number]) => (e.kind === "own" ? { kind: "own" as const, job: ownRow(e.job) } : { kind: "market" as const, card: marketRow(e.card) });
  return (
    <main className="ams page jb" lang={MARKET_LANG_TAG[lang]}>
      <ListExitMemory />
      {/* An empty board and an unreachable ATS look identical to a visitor,
          and they are not the same thing to whoever has to fix it. */}
      {!ok && !withMarket ? (
        <>
          <section className="jb-hero">
            <div className="jb-wrap">
              <span className="jb-eb">{MARKET_TEXTS[lang].openJobs}</span>
              <h1>{heading}</h1>
            </div>
          </section>
          <div className="jb-wrap jb-body1">
            <p className="jl-note">{t.couldNotLoad}</p>
            {relatedNav}
          </div>
        </>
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
          ids={list.ids}
          emailHref={newsletterHref(state)}
          facetHrefs={facetHrefs}
          live={indexUrl ? { url: indexUrl } : undefined}
          hero={{ heading: countryTitle ? undefined : heading, subline, lede, langSwitch, eyebrow: MARKET_TEXTS[lang].openJobs }}
          near={list.near ? { name: list.near.name, county: list.near.county } : null}
          inCountry={list.inCountry}
          before={placement === "above" ? <SignupBand t={t} /> : null}
          after={relatedNav}
          items={{
            // ORDER 693: our own jobs as index rows, so the server and the browser draw the same items.
            entries: entries.map(toRow),
            sponsored: list.sponsored.map(toRow),
            ats: atsBaseUrl(),
            staffPictures,
            privateTest: marketPrivateTest,
            testPhoto: testPhoto && marketPrivateTest,
            lede: withMarket,
          }}
        />
      )}

      {placement === "below" ? <SignupBand t={t} /> : null}
    </main>
  );
}
