import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fitDescription, fitTitle } from "@/lib/seo/meta-length";

import { AdvertText } from "@/components/jobs/AdvertText";
import { JobBackLink } from "@/components/jobs/JobBack";
import { MarketJobCard } from "@/components/jobs/MarketJobCard";
import { KeyFacts, NorwegianCourseBox } from "@/components/jobs/MarketJobParts";
import { MarketLanguageSwitch } from "@/components/jobs/MarketLanguageSwitch";
import {
  ApplyDirectButton,
  MarketReactions,
  MarketViewBeacon,
  PhoneGroups,
  RecommendButton,
  ReportAdvert,
} from "@/components/jobs/MarketJobClient";
import { Icon } from "@/components/site/Icon";
import { fetchMarketJob, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { fetchPayCheck } from "@/lib/pay/fetch";
import { payHrefForJobTrade } from "@/lib/pay/pure";
import {
  MARKET_LANG_TAG,
  MARKET_TEXTS,
  fitQuestionsShown,
  marketLangHref,
  parseMarketLang,
  tradeName,
  type MarketLang,
} from "@/lib/market-jobs/i18n";
import { MAP_HEIGHT, MAP_WIDTH, advertFor, isEmptyAdvert, isMarketId, mapImageUrl, marketCardView, marketJobPath, marketPageIndexable, openMapUrl, pageEyebrow, photoPosition } from "@/lib/market-jobs/pure";
import { TEST_PHOTO, photoOf } from "@/lib/market-jobs/list-item";
import type { MarketSiteCard, MarketSiteDetail } from "@/lib/market-jobs/types";
import { SHARE_HEIGHT, SHARE_WIDTH } from "@/lib/share-picture/glimt-share";
import { marketShareInputs, marketShareVersion } from "@/lib/share-picture/market-share";

/**
 * One job from the Norwegian market, on our own site (ORDER 514, boards 3, 4
 * and 5 of the approved mockup).
 *
 * Per request and never cached: the ATS answers a visitor without a staff
 * preview with a 404 while the Go public switch is off, and a cached answer
 * would hand a preview to the next visitor. ORDER 654: since the owner went
 * public (1 December 2026) an open job seen by an ordinary visitor may be found
 * in search; a closed job, a missing page and any staff preview stay noindex.
 *
 * EN, NO or RO from ?lang= (rule 7): the page renders in the chosen language
 * on the server; the advert's own words stay as the advert wrote them.
 *
 * ORDER 694, the order a job seeker reads in: the band (back link, language,
 * title, place, Recruitment), Key facts, the advert, the course box, How
 * ArbeidMatch can recommend you, Where the job is, More jobs of the trade, and
 * last the Job ID line with Report this advert. Each action once per width:
 * on a computer a card on the right that stays on screen; on a tablet and a
 * phone Check my pay and the apply button under Key facts and Check if I fit in
 * the bar at the bottom. The four reactions follow the screen. A job with a
 * photo shows it first in the main column, the title on it.
 */
export const dynamic = "force-dynamic";

/**
 * His words, 8 December 2026: an advert that asks for Norwegian is shown in
 * Norwegian. A language chosen in the address still wins.
 */
/**
 * His words, 17 December 2026: "sa nu fie jumate engleza jumate norvegiana niciodata". The advert is
 * shown in the stored English on every page (his word of 8 December 2026), so a page with an advert
 * speaks the language of the words it shows, headings and Key facts included, whatever ?lang asks.
 * Only a page with no advert (a closed job) keeps the language asked.
 */
function pageLang(asked: string | string[] | undefined, job: MarketSiteDetail | null | undefined): MarketLang {
  const raw = (Array.isArray(asked) ? asked[0] : asked)?.trim();
  const chosen = raw ? parseMarketLang(raw) : job?.norwegianRequired ? "no" : "en";
  if (!job) return chosen;
  const advert = advertFor(job, chosen);
  return isEmptyAdvert(advert.words) ? chosen : advert.wordsLang;
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string | string[]; testphoto?: string | string[] }> };

const NOINDEX: Metadata["robots"] = { index: false, follow: false };

const SITE = "https://www.arbeidmatch.no";

async function load(id: string) {
  if (!isMarketId(id)) return null;
  const token = await previewTokenFromCookies();
  const found = await fetchMarketJob(id, token);
  return found ? { ...found, token } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const asked = (await searchParams).lang;
  const found = await load(id);
  const lang = pageLang(asked, found?.job);
  // ORDER 954: the link card's picture (share-image/route.tsx), the same English picture for every ?lang.
  const pageUrl = `${SITE}${marketJobPath(id)}`;
  const picture = (version: string, alt: string) => ({ url: `${pageUrl}/share-image?v=${version}`, width: SHARE_WIDTH, height: SHARE_HEIGHT, type: "image/png", alt });
  // ORDER 652: a closed job or a missing one shares nothing of the advert, only the page's own words on the plain tile.
  const plain = (words: string, version: string, title: Metadata["title"]): Metadata => ({
    title,
    robots: NOINDEX,
    openGraph: { title: words, url: pageUrl, type: "website", images: [picture(version, words)] },
    twitter: { card: "summary_large_image", title: words, images: [picture(version, words)] },
  });
  if (!found) return plain(MARKET_TEXTS[lang].notFound, "notfound", `${MARKET_TEXTS[lang].notFound} | ArbeidMatch`);
  const { job, staff, token } = found;
  // ORDER 652: a closed job names nothing of the advert, not even its place.
  if (job.state === "closed") return plain(MARKET_TEXTS[lang].closed, "closed", { absolute: `${MARKET_TEXTS[lang].closed} | ArbeidMatch` });
  const view = marketCardView(job, false, lang);
  const title = fitTitle(`${view.title}${job.place ? `, ${job.place}` : ""} | ArbeidMatch`);
  // ORDER 713: a description of its own, from the card's facts in the page's language.
  const description = fitDescription(
    [[view.title, view.placeLine].filter(Boolean).join(", "), ...view.badges.map((b) => b.label)]
      .map((s) => s.trim().replace(/[.\s]+$/, ""))
      .filter(Boolean)
      .join(". ") + ".",
  );
  const image = picture(marketShareVersion(marketShareInputs(job)), title);
  return {
    title: { absolute: title },
    description,
    robots: marketPageIndexable(job, staff, token) ? { index: true, follow: true } : NOINDEX,
    // The address without ?lang, so the three languages are one page to a search engine.
    alternates: marketPageIndexable(job, staff, token) ? { canonical: marketJobPath(job.id) } : undefined,
    // ORDER 954: the job's own title and description on a shared link, never the site's.
    openGraph: { title, description, url: pageUrl, type: "article", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** ORDER 694: the number of views with the eye, beside the title; absent from an ATS that predates it. */
function Views({ n, lang }: { n: number | undefined; lang: MarketLang }) {
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const v = Math.max(0, Math.trunc(n));
  return (
    <span className="mj-views" role="img" aria-label={MARKET_TEXTS[lang].viewsLabel(v)}>
      <Icon name="eye" />
      {v}
    </span>
  );
}

/** Board 3: where the job is. Only the municipality is known, so the workplace itself is left to the interview. */
function WhereTheJobIs({ job, placeLine, lang }: { job: MarketSiteDetail; placeLine: string; lang: MarketLang }) {
  if (!job.map) return null;
  const t = MARKET_TEXTS[lang];
  return (
    <div className="card mj-where">
      <div className="mj-where-h">
        <h2 className="mj-h2 mj-grp-h">
          <Icon name="pin" />
          {t.whereTitle}
        </h2>
        <a href={openMapUrl(job.map)} target="_blank" rel="noopener noreferrer">
          {t.openMap}
        </a>
      </div>
      <div className="mj-map">
        {/* eslint-disable-next-line @next/next/no-img-element -- a picture from the public map service, not a site asset */}
        <img src={mapImageUrl(job.map)} width={MAP_WIDTH} height={MAP_HEIGHT} alt={t.mapOf(job.place ?? placeLine)} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
        <span className="mj-map-pin" aria-hidden="true">
          <Icon name="pin" />
        </span>
      </div>
      {/* ORDER 688: the place itself is in the header; this line does not print it again. */}
      <p className="mj-where-t">{t.whereText}</p>
      <p className="mj-map-src">© Kartverket</p>
    </div>
  );
}

function similarOf(job: MarketSiteDetail): MarketSiteCard[] {
  return job.similar.filter((s: MarketSiteCard) => s.id !== job.id);
}

function SimilarJobs({ job, lang }: { job: MarketSiteDetail; lang: MarketLang }) {
  const similar = similarOf(job);
  if (similar.length === 0) return null;
  return (
    <section className="mj-sim" aria-labelledby="mj-sim-h">
      <h2 id="mj-sim-h" className="mj-h2 mj-grp-h">
        {MARKET_TEXTS[lang].moreJobs(tradeName(job.trade, lang).toLowerCase())}
      </h2>
      <div className="jgrid mjgrid">
        {similar.map((card) => (
          <MarketJobCard key={card.id} card={card} privateTest={job.privateTest} lang={lang} />
        ))}
      </div>
    </section>
  );
}

export default async function MarketJobPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const found = await load(id);
  if (!found) notFound();
  const { job } = found;
  const lang = pageLang(query.lang, job);
  const t = MARKET_TEXTS[lang];
  const v = marketCardView(job, false, lang);
  // ORDER 688: Check if I fit asks in the page's language when RecOS sends it; a job that asks for Norwegian keeps its Norwegian.
  const fit = fitQuestionsShown(job, lang);
  // ORDER 619: the employer's application page, else the advert; an ATS from before it sends only the advert.
  const applyUrl = job.applyUrl !== undefined ? job.applyUrl : job.checkSourceUrl;
  const pay = v.payStated ? (v.pay ?? t.payAgreed) : t.payAgreed;
  const tag = MARKET_LANG_TAG[lang];
  const top = (
    <div className="mj-top">
      <JobBackLink className="crumb" href={marketLangHref("/jobs", lang)}>
        <Icon name="back" />
        {t.openJobs}
      </JobBackLink>
      <JobBackLink className="job-fab" href={marketLangHref("/jobs", lang)} aria-label={t.openJobs}>
        <Icon name="back" />
        Back
      </JobBackLink>
      {/* One language per page: with the advert in one language there is nothing to switch to. */}
      {isEmptyAdvert(advertFor(job, lang).words) ? (
        <MarketLanguageSwitch path={marketJobPath(job.id)} current={lang} explicit={job.norwegianRequired === true} />
      ) : null}
    </div>
  );
  // ORDER 688: the trade over the title only when the title does not already say it.
  const tradeLine = pageEyebrow(job, lang);

  if (job.state === "closed") {
    return (
      <main className="ams page mjpage" lang={tag}>
        <MarketViewBeacon id={job.id} />
        <section className="dark band">
          <div className="w">
            {top}
            {job.privateTest ? <p className="mj-test">{t.privateTest}</p> : null}
            {/* ORDER 652: our id and the trade only; nothing of the advert stays once it closed at the source. */}
            {tradeLine ? <span className="eb">{tradeLine}</span> : null}
            <h1>{v.title}</h1>
            <p className="mj-place">{t.jobId(job.id)}</p>
            <p className="mj-closed" role="status">
              {t.closed}
            </p>
          </div>
        </section>
        <section className="sec">
          <div className="w">
            <SimilarJobs job={job} lang={lang} />
            <p className="jl-note">
              <Link href={marketLangHref("/jobs", lang)}>{t.seeEveryJob}</Link>
            </p>
          </div>
        </section>
      </main>
    );
  }

  // ORDER 694: the frozen test photo (?testphoto=1) only on a private test job, as the list does (ORDER 693).
  const photo = job.privateTest && query.testphoto === "1" ? TEST_PHOTO : photoOf(job.photo);
  // The title block: in the band, or on the photo when the job has one.
  const heading = (
    <div className="mj-head">
      {tradeLine ? <span className="eb">{tradeLine}</span> : null}
      <h1>{v.title}</h1>
      {/* ORDER 660: the position as the employer named it, under our trade word. */}
      {v.advertTitle ? <p className="mj-advtitle">{v.advertTitle}</p> : null}
      <p className="mj-place">{v.placeLine}</p>
      {/* ORDER 694: language and positions are rows of Key facts; only Recruitment stays here. */}
      {job.recruitmentOnly ? (
        <p className="mj-badges">
          <span className="mj-badge navy">{t.recruitment}</span>
        </p>
      ) : null}
    </div>
  );
  // His words, 17 December 2026: Check my pay opens what the role pays in Norway, in a new tab, never a window
  // inside the job that reads like this employer's conditions. No pay check answers: no button.
  const payCheck = await fetchPayCheck(found.token, found.token ? undefined : 300);
  const payHref = payCheck ? payHrefForJobTrade(payCheck, job.trade?.key, lang === "no" ? "no" : "en") : null;
  const payButton = (className: string) =>
    payHref ? (
      <a className={className} href={payHref} target="_blank" rel="noopener">
        {t.checkMyPay}
      </a>
    ) : null;
  const applyButton = applyUrl ? <ApplyDirectButton id={job.id} url={applyUrl} lang={lang} /> : null;
  const where = Boolean(job.map);
  const similar = similarOf(job).length > 0;

  return (
    <main className="ams page mjpage" lang={tag}>
      <MarketViewBeacon id={job.id} />

      <section className={`dark band${photo ? " mj-slim" : ""}`}>
        <div className="w">
          {top}
          {job.privateTest ? <p className="mj-test">{t.privateTest}</p> : null}
          {photo ? null : (
            <div className="mj-hero">
              {heading}
              <Views n={job.views} lang={lang} />
            </div>
          )}
        </div>
      </section>

      <section className="sec">
        <div className="w mj-grid">
          <div className="mj-main">
            {photo ? (
              <div className="mj-photo" style={{ backgroundImage: `url(${JSON.stringify(photo.url)})`, backgroundPosition: photoPosition(photo) }}>
                <Views n={job.views} lang={lang} />
                {heading}
              </div>
            ) : null}

            <KeyFacts job={job} pay={pay} lang={lang} />

            {/* Tablet and phone: the actions under Key facts; Check if I fit is in the bar at the bottom. */}
            <div className="card mj-acts mj-acts-in">
              {/* Until the next order makes it the result of Check if I fit, Recommend me stays a button here. */}
              <RecommendButton id={job.id} fit={fit} className="btn ghost" lang={lang} />
              {payButton("btn ghost")}
              {applyButton}
            </div>

            {/* ORDER 659: the advert, in the language chosen at the top of the page. */}
            <AdvertText job={job} lang={lang} />

            {/* His words, 8 December 2026: Report this advert sits under the advert, not under the similar jobs. */}
            {/* ORDER 1134: a div, not a paragraph. Report this advert carries a dialog with a form; inside a
                paragraph the browser closed the paragraph at the dialog, the server markup no longer matched, and
                React threw error 418 and drew the page again. */}
            <div className="mj-foot">
              <span>{t.jobIdFrom(job.id)}</span>
              <ReportAdvert id={job.id} lang={lang} />
            </div>

            {/* ORDER 688: a job that asks for Norwegian offers a course recommendation, on request. */}
            <NorwegianCourseBox job={job} lang={lang} />

            <PhoneGroups className="mj-more">
              <details className="mj-grp" data-key="help" open>
                <summary className="mj-grp-s">{t.goldTitle}</summary>
                <div className="card mj-gold">
                  <h2 className="mj-h2 mj-grp-h">{t.goldTitle}</h2>
                  <p>
                    <b>{t.bigAdvantageLabel}</b> {t.bigAdvantage}
                  </p>
                  <ol className="mj-steps">
                    <li>
                      <span aria-hidden="true">1</span>
                      {t.step1}
                    </li>
                    <li>
                      <span aria-hidden="true">2</span>
                      {t.step2}
                    </li>
                    <li>
                      <span aria-hidden="true">3</span>
                      {t.step3}
                    </li>
                  </ol>
                </div>
              </details>
              {where ? (
                <details className="mj-grp" data-key="where" open>
                  <summary className="mj-grp-s">{t.whereTitle}</summary>
                  <WhereTheJobIs job={job} placeLine={v.placeLine} lang={lang} />
                </details>
              ) : null}
              {similar ? (
                <details className="mj-grp" data-key="more" open>
                  <summary className="mj-grp-s">{t.moreJobs(tradeName(job.trade, lang).toLowerCase())}</summary>
                  <SimilarJobs job={job} lang={lang} />
                </details>
              ) : null}
            </PhoneGroups>
          </div>

          {/* Computer: each action once, in a card that stays on screen. */}
          <aside className="mj-side" aria-label={t.actions}>
            <div className="card mj-acts">
              <RecommendButton id={job.id} fit={fit} className="btn gold" label={t.checkIfIFit} lang={lang} />
              <RecommendButton id={job.id} fit={fit} className="btn ghost" lang={lang} />
              {payButton("btn ghost")}
              {applyButton}
            </div>
            {/* His words, 17 December 2026: on a computer the four reactions sit right under Søk direkte. */}
            <MarketReactions id={job.id} title={v.title} place={job.place} pay={v.payStated ? v.pay : null} hearts={job.hearts} shares={job.shares} lang={lang} />
          </aside>
        </div>
      </section>

      {/* Tablet and phone: the same four down the right edge, above the bottom bar. */}
      <MarketReactions id={job.id} title={v.title} place={job.place} pay={v.payStated ? v.pay : null} hearts={job.hearts} shares={job.shares} lang={lang} />

      {/* Tablet and phone: Check if I fit always in reach. */}
      <div className="jobbar">
        <span>
          {v.pay}
          <small>{v.placeLine}</small>
        </span>
        <RecommendButton id={job.id} fit={fit} className="btn gold" label={t.checkIfIFit} lang={lang} />
      </div>
    </main>
  );
}
