import Link from "next/link";

import { Icon } from "@/components/site/Icon";
import { JobPostingJsonLd } from "@/components/seo/JobPostingJsonLd";
import { atsBaseUrl, jobCardImage, jobUrl, rateLine, type PublicJob } from "@/lib/jobs-fetch";
import { signupPlacement } from "@/lib/jobs-signup-placement";
import { LIST_TEXTS, MARKET_LANG_TAG, MARKET_TEXTS, facetPillLabel, marketLangHref, type ListTexts, type MarketLang } from "@/lib/market-jobs/i18n";
import { mergeNewestFirst, staffPictureUrl } from "@/lib/market-jobs/pure";
import type { MarketSiteCard } from "@/lib/market-jobs/types";
import { JobShareButton } from "./JobEngagement";
import { JobNumbers } from "./JobNumbers";
import { MarketJobCard } from "./MarketJobCard";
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

/**
 * One job card of the approved mockup: the advert's own photo filling the
 * frame, the trade, the title, where and who employs, the pay, and the whole
 * card one link to the advert. A signed-in member of staff also gets "Change
 * picture (staff)" on the photo (rule 16), straight to the job's picture editor
 * in RecOS; it sits beside the card's link, never inside it.
 */
export function JobCard({ job, lang = "en", staffPicture = false }: { job: PublicJob; lang?: MarketLang; staffPicture?: boolean }) {
  const t = LIST_TEXTS[lang];
  // Our adverts are written in English: on a Norwegian or Romanian list their own words say so to a screen reader.
  const own = lang === "en" ? undefined : "en";
  const href = jobUrl(job);
  // ORDER 688: the fallback place in the list's language.
  const where = (job.location ?? "").trim() || (job.country ?? "").trim() || t.norway;
  const rate = rateLine(job);
  // HIS WORDS, 4 October 2026: the card never names the client, so it says what the reader can know.
  const employs = job.engagement === "staffing" ? t.employedByUs : job.engagement === "recruitment" ? t.networkPartner : null;
  const dsb = job.public_requires_dsb || job.industry === "electrical";
  // ORDER 602: English first, with the Norwegian trade name beside it, as on the market cards.
  const title = (job.title_en ?? "").trim() || job.title;
  const tradeNo = (job.trade_no ?? "").trim();
  const body = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="jc-ph" src={jobCardImage(job)} alt="" loading="lazy" />
      <span className="jc-b">
        <span className="eb" lang={job.category ? own : undefined}>{job.category || t.openPosition}</span>
        <h3 lang={own}>{title}</h3>
        {tradeNo && tradeNo !== title ? (
          <span className="jc-no">
            {MARKET_TEXTS[lang].norwegianLabel} <span lang="nb">{tradeNo}</span>
          </span>
        ) : null}
        <p>{[where, employs].filter(Boolean).join(" · ")}</p>
        <span className="jc-m">
          {MARKET_TEXTS[lang].euEea}
          {dsb ? ` · ${t.dsbCertified}` : ""}
        </span>
        <JobNumbers views={job.public_views} likes={job.public_likes} shares={job.public_shares} lang={lang} />
        {job.public_requires_norwegian === true ? (
          <span className="mj-badges">
            <span className="mj-badge navy">{MARKET_TEXTS[lang].norwegianRequired}</span>
            {/* ORDER 688: the one line under the badge, as on the market cards. */}
            <span className="mjc-hint">{MARKET_TEXTS[lang].courseHint}</span>
          </span>
        ) : null}
        <span className="jc-f">
          <span>{rate ?? t.payInAdvert}</span>
          <Icon name="arrow" />
        </span>
      </span>
    </>
  );
  const card = href ? (
    <a className="jc" href={href}>
      {body}
    </a>
  ) : (
    <div className="jc">{body}</div>
  );
  // The Share button sits beside the card's link, never inside it (a button inside a link is two targets in one).
  return (
    <div className="jc-staff">
      {card}
      {href ? <JobShareButton id={job.id} title={title} path={href} lang={lang} /> : null}
      {staffPicture ? (
        <a className="mj-test jc-pic" href={staffPictureUrl(atsBaseUrl(), job.id)} title={MARKET_TEXTS[lang].staffOnly}>
          <Icon name="edit" />
          {MARKET_TEXTS[lang].changePicture}
        </a>
      ) : null}
    </div>
  );
}

type Pill = { href: string; label: string; count: number };

/** How many neighbouring lists sit in the filter row; the rest stay linked under the list. */
const FILTER_PILLS = 5;

/**
 * One list of adverts, drawn the same way wherever it appears: /jobs and every
 * trade-and-town page under it (ORDER 295, stage 3, from the approved mockup).
 * The list comes first, with the filters as pills that are links to the
 * trade-and-town pages, so a filtered list keeps its own address. The markup
 * travels with the list: a page listing four carpenter adverts carries those
 * four as JobPosting.
 */
export function JobsListing({
  jobs,
  ok,
  heading,
  subline,
  lede,
  related,
  current,
  total,
  signup = false,
  marketJobs = [],
  marketPrivateTest = false,
  staffPictures = false,
  lang = "en",
  langSwitchPath,
  english,
}: {
  jobs: PublicJob[];
  ok: boolean;
  heading: string;
  /** ORDER 688: the small line under the headline with the live count ("96 open today. New ones are added every day."). */
  subline?: string;
  lede: string;
  /** Neighbouring pages that also have adverts on them. Never a dead link. */
  related?: Pill[];
  /** The trade-and-town page this list is, shown as the chosen pill. */
  current?: Pill;
  /** Every open job, for the "All" pill. */
  total?: number;
  /** Show the sign-up band, above or after the list by `signupPlacement`. */
  signup?: boolean;
  /**
   * Jobs from the Norwegian market (ORDER 514), mixed in newest first. Empty for
   * every visitor while the owner's Go public switch is off. They are never in
   * the JobPosting markup: those pages are not indexed until Go public.
   */
  marketJobs?: MarketSiteCard[];
  /** The ATS said this list is a private test: every market card says so. */
  marketPrivateTest?: boolean;
  /** A signed-in member of staff is looking: our cards offer Change picture (rule 16). */
  staffPictures?: boolean;
  /** The language of the frame, the market cards and our cards' fixed labels (rule 7). Our adverts keep their own words. */
  lang?: MarketLang;
  /** Where the EN | NO | RO switch points, with the list's own query; no switch without it. */
  langSwitchPath?: string;
  /** The "English works" pill (ORDER 596): a link like the others, shown only when it has jobs behind it or is chosen. */
  english?: { href: string; count: number; on: boolean };
}) {
  const t = LIST_TEXTS[lang];
  const entries = mergeNewestFirst(jobs, marketJobs, (job) => job.published_at ?? job.created_at);
  const placement = signup ? signupPlacement(entries.length) : null;
  const pills = (related ?? []).slice(0, FILTER_PILLS);
  const more = (related ?? []).slice(FILTER_PILLS);
  const allOn = !current && !english?.on;
  return (
    <main className="ams page" lang={MARKET_LANG_TAG[lang]}>
      <JobPostingJsonLd jobs={jobs} />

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
        </div>
      </section>

      {placement === "above" ? <SignupBand t={t} /> : null}

      <section className="sec">
        <div className="w">
          <nav className="pills" style={{ marginTop: 0 }} aria-label={t.filterJobs}>
            <Link className={`pill${allOn ? " on" : ""}`} href={marketLangHref("/jobs", lang)} aria-current={allOn ? "page" : undefined}>
              {t.all}{typeof total === "number" && total > 0 ? <b>{total}</b> : null}
            </Link>
            {english && (english.on || english.count > 0) ? (
              <Link className={`pill${english.on ? " on" : ""}`} href={english.href} aria-current={english.on ? "page" : undefined}>
                {MARKET_TEXTS[lang].englishWorks} <b>{english.count}</b>
              </Link>
            ) : null}
            {current ? (
              <Link className="pill on" href={current.href} aria-current="page">
                {facetPillLabel(current.label, lang)} <b>{current.count}</b>
              </Link>
            ) : null}
            {pills.map((p) => (
              <Link key={p.href} className="pill" href={p.href}>
                {facetPillLabel(p.label, lang)} <b>{p.count}</b>
              </Link>
            ))}
          </nav>
          {/* An empty board and an unreachable ATS look identical to a visitor,
              and they are not the same thing to whoever has to fix it. */}
          {!ok ? (
            <p className="jl-note">{t.couldNotLoad}</p>
          ) : entries.length === 0 ? (
            <p className="jl-note">
              {t.nothingOpen} <Link href={marketLangHref("/jobs", lang)}>{MARKET_TEXTS[lang].seeEveryJob}</Link>.
            </p>
          ) : (
            // ORDER 688: with market cards in it, the grid lines up the cards of a row (site.css, .mjgrid).
            <div className={marketJobs.length > 0 ? "jgrid mjgrid" : "jgrid"}>
              {entries.map((entry) =>
                entry.kind === "own" ? (
                  <JobCard key={entry.job.id} job={entry.job} lang={lang} staffPicture={staffPictures} />
                ) : (
                  <MarketJobCard key={entry.card.id} card={entry.card} privateTest={marketPrivateTest} lang={lang} />
                ),
              )}
            </div>
          )}

          {more.length > 0 ? (
            <nav className="jl-more" aria-label={t.otherLists}>
              <h2 className="eb">{t.alsoOpen}</h2>
              <div className="pills">
                {more.map((item) => (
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
