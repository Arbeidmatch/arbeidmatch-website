import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fitDescription, fitTitle } from "@/lib/seo/meta-length";

import { JobBackLink } from "@/components/jobs/JobBack";
import { MarketJobCard } from "@/components/jobs/MarketJobCard";
import { NorwegianCourseBox } from "@/components/jobs/MarketJobParts";
import { MarketLanguageSwitch } from "@/components/jobs/MarketLanguageSwitch";
import {
  ApplyDirectButton,
  CheckIfIFitButton,
  MarketReactions,
  MarketViewBeacon,
  PayQuestions,
  ReportAdvert,
} from "@/components/jobs/MarketJobClient";
import { JdAdvert } from "@/components/job-detail/JdAdvert";
import { JdHelpbar, JdMoreJobs, NorwayFlag, marketTrade, moreJobRows } from "@/components/job-detail/JdMoreJobs";
import { JdPopups } from "@/components/job-detail/JdPopups";
import { JdAlertsButton, JdRail, JdSeeOnMap } from "@/components/job-detail/JdRail";
import { getBoard } from "@/lib/jobs-facets";
import type { JobFacts } from "@/lib/help-chat/answer";
import { helpChatOnForRequest } from "@/lib/help-chat/switch";
import { marketOpening } from "@/lib/job-detail/advert-payload";
import { placePoint } from "@/lib/job-detail/places";
import { MARKET_HOW, jdTexts } from "@/lib/job-detail/texts";
import "../../../job-detail.css";
import { Icon } from "@/components/site/Icon";
import { fetchMarketJob, fetchMarketReplacement, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import {
  MARKET_LANG_TAG,
  MARKET_TEXTS,
  fitQuestionsShown,
  marketLangHref,
  parseMarketLang,
  tradeName,
  type MarketLang,
} from "@/lib/market-jobs/i18n";
import { advertFor, isEmptyAdvert, isMarketId, keyFactRows, marketCardView, marketJobPath, marketPageIndexable, minimumAnswer, pageEyebrow, typicalAnswer } from "@/lib/market-jobs/pure";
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
  if (!found) {
    // ORDER 1281: the same job is published with us, so an old link leads there. Not permanent: the advert comes back when ours closes.
    const ours = isMarketId(id) ? await fetchMarketReplacement(id, await previewTokenFromCookies()) : null;
    if (ours) redirect(ours);
    notFound();
  }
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
  const applyButton = applyUrl ? <ApplyDirectButton id={job.id} url={applyUrl} lang={lang} /> : null;
  const jt = jdTexts(lang);
  const how = MARKET_HOW[lang];
  const trade = marketTrade(job.trade);
  const [board, facts, chatOn] = [await getBoard().catch(() => null), keyFactRows(job, lang), await helpChatOnForRequest().catch(() => false)];
  // ORDER 1285 DO 14: our jobs of the same trade, then the market adverts RecOS sends as similar.
  const rows = moreJobRows({ trade, marketTradeKey: job.trade?.key ?? null, exceptMarketId: job.id, own: board?.jobs ?? [], market: similarOf(job) });
  const opening = marketOpening(job, lang);
  const kicker = [tradeLine, t.localEmployer.charAt(0).toUpperCase() + t.localEmployer.slice(1)].filter(Boolean).join(" · ");
  const contactPreset = `about=A job I saw;job=${job.id}`;
  const placeText = [...new Set([job.place, job.county, "Norway"].filter(Boolean))].join(", ");
  // ORDER 1287, DO 2: the Help chat answers from the advert's facts as RecOS sends them, in English.
  const chatFacts: JobFacts = {
    kind: "market",
    model: null,
    pay: v.payStated ? v.pay : null,
    payAgreed: !v.payStated,
    housing: job.housing?.text?.trim() || null,
    travel: job.travelToNorway?.text?.trim() || null,
    hours: job.hours?.trim() || null,
    start: job.start?.trim() || null,
    contract: job.employment?.trim() || null,
    where: job.place ? placeText : null,
    norwegianRequired: job.norwegianRequired === true,
    englishWorks: job.englishWorks === true && job.norwegianRequired !== true,
    applyDirect: Boolean(applyUrl),
  };

  return (
    <main className="ams jd mjpage" data-kind="market" lang={tag}>
      <MarketViewBeacon id={job.id} />

      {/* DO 9: views, interested, send, keep and pass in the Glimt rail, the Help chat button last. */}
      <JdRail views={job.views} lang={lang}>
        <MarketReactions id={job.id} title={v.title} place={job.place} pay={v.payStated ? v.pay : null} hearts={job.hearts} shares={job.shares} lang={lang} />
      </JdRail>

      <section className="jd-hero">
        <div className="jd-wrap">
          {job.privateTest ? <p className="jd-test">{t.privateTest}</p> : null}
          <div className={`jd-hgrid${photo ? "" : " nophoto"}`}>
            <div>
              {kicker ? <p className="jd-kicker">{kicker}</p> : null}
              <h1>{v.title}</h1>
              {/* ORDER 660: the position as the employer named it, under our trade word. */}
              {v.advertTitle ? <p className="jd-no">{v.advertTitle}</p> : null}
              <p className="jd-place">
                <NorwayFlag />
                <span>{placeText}</span>
              </p>
              <p className="jd-sal">{pay}</p>
              <div className="jd-salq">
                <PayQuestions minimum={minimumAnswer(job, lang)} typical={typicalAnswer(job, lang)} lang={lang} />
              </div>
              {job.recruitmentOnly ? <p className="jd-kicker" style={{ marginTop: 14 }}>{t.recruitment}</p> : null}
            </div>
            {photo ? (
              <div className="jd-photo">
                {/* DO 2: the whole photo in its own proportions, never cropped. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="jd-wrap jd-body">
        <div>
          <section className="jd-sec" id="jd-facts">
            <h2>{jt.jobDetails}</h2>
            <dl className="jd-dl">
              {facts.map((row) => (
                <div key={row.label} style={{ display: "contents" }}>
                  <dt>{row.label}</dt>
                  <dd>
                    {row.value}
                    {row.notes.map((n) => (
                      <small key={n}>{n}</small>
                    ))}
                  </dd>
                </div>
              ))}
              {job.place ? (
                <div style={{ display: "contents" }}>
                  <dt>{jt.whereTitle}</dt>
                  <dd>
                    {placeText}
                    {job.map ? (
                      <small>
                        <JdSeeOnMap lang={lang} />
                      </small>
                    ) : null}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <JdAdvert
            kind="market"
            refId={job.id}
            lang={lang}
            howItWorks={
              <details className="jd-acc how">
                <summary>{jt.howItWorks}</summary>
                {applyUrl ? (
                  <>
                    <h4 className="jd-hsub">{how.direct}</h4>
                    <ol>
                      {how.directSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  </>
                ) : null}
                <h4 className="jd-hsub">{how.us}</h4>
                <ol>
                  {how.usSteps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </details>
            }
          >
            <h2>{jt.aboutPosition}</h2>
            {opening ? <p>{opening}</p> : null}
          </JdAdvert>

          <section className="jd-sec">
            {/* ORDER 1134: a div, not a paragraph: Report this advert carries a dialog with a form. */}
            <div className="jd-meta-line">
              <span>{t.jobIdFrom(job.id)}</span>
              <ReportAdvert id={job.id} lang={lang} />
            </div>
          </section>

          {/* ORDER 688: a job that asks for Norwegian offers a course recommendation, on request. */}
          {job.norwegianRequired ? (
            <section className="jd-sec">
              <NorwegianCourseBox job={job} lang={lang} />
            </section>
          ) : null}

          <section className="jd-sec">
            <h2>{t.goldTitle}</h2>
            <p className="jd-prose" style={{ margin: 0 }}>
              <b>{t.bigAdvantageLabel}</b> {t.bigAdvantage}
            </p>
            <ol className="jd-steps">
              <li>{t.step1}</li>
              <li>{t.step2}</li>
              <li>{t.step3}</li>
            </ol>
          </section>
        </div>
      </div>

      <JdMoreJobs
        heading={t.moreJobs(tradeName(job.trade, lang).toLowerCase())}
        rows={rows}
        chips={[{ href: marketLangHref("/jobs", lang), label: t.seeEveryJob }]}
      />

      <JdHelpbar preset={contactPreset} />

      {/* DO 10: alerts, Back, Apply at the employer and Check fit, the only gold button. */}
      <div className="jd-pbar mkt">
        <div className="jd-pin">
          <JdAlertsButton lang={lang} />
          <JobBackLink className="jd-btn ghost bk" href={marketLangHref("/jobs", lang)} aria-label={t.openJobs}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 6-6 6 6 6" />
            </svg>
            <span>{jt.back}</span>
          </JobBackLink>
          {applyButton}
          <CheckIfIFitButton id={job.id} fit={fit} className="btn gold" lang={lang} trade={job.trade} />
        </div>
      </div>

      <JdPopups kind="market" trade={trade} city={placePoint(job.place)?.name ?? null} refId={job.id} contactPreset={contactPreset} chat={{ on: chatOn, facts: chatFacts }} />
    </main>
  );
}
