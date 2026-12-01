import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdvertText } from "@/components/jobs/AdvertText";
import { MarketJobCard } from "@/components/jobs/MarketJobCard";
import { MarketLanguageSwitch } from "@/components/jobs/MarketLanguageSwitch";
import {
  ApplyDirectButton,
  CheckMyPayButton,
  MarketActionRail,
  MarketViewBeacon,
  RecommendButton,
  ReportAdvert,
} from "@/components/jobs/MarketJobClient";
import { Icon } from "@/components/site/Icon";
import { fetchMarketJob, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import {
  MARKET_LANG_TAG,
  MARKET_TEXTS,
  fixedPhrase,
  floorLawText,
  floorSourceText,
  marketLangHref,
  parseMarketLang,
  tradeName,
  type MarketLang,
} from "@/lib/market-jobs/i18n";
import { MAP_HEIGHT, MAP_WIDTH, isMarketId, mapImageUrl, marketCardView, marketJobPath, marketPageIndexable, openMapUrl } from "@/lib/market-jobs/pure";
import type { MarketSiteCard, MarketSiteDetail } from "@/lib/market-jobs/types";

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
 */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string | string[] }> };

const NOINDEX: Metadata["robots"] = { index: false, follow: false };

async function load(id: string) {
  if (!isMarketId(id)) return null;
  const token = await previewTokenFromCookies();
  const found = await fetchMarketJob(id, token);
  return found ? { ...found, token } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const lang = parseMarketLang((await searchParams).lang);
  const found = await load(id);
  if (!found) return { title: `${MARKET_TEXTS[lang].notFound} | ArbeidMatch`, robots: NOINDEX };
  const { job, staff, token } = found;
  // ORDER 652: a closed job names nothing of the advert, not even its place.
  if (job.state === "closed") return { title: { absolute: `${MARKET_TEXTS[lang].closed} | ArbeidMatch` }, robots: NOINDEX };
  const title = marketCardView(job, false, lang).title;
  return {
    title: { absolute: `${title}${job.place ? `, ${job.place}` : ""} | ArbeidMatch` },
    robots: marketPageIndexable(job, staff, token) ? { index: true, follow: true } : NOINDEX,
    // The address without ?lang, so the three languages are one page to a search engine.
    alternates: marketPageIndexable(job, staff, token) ? { canonical: marketJobPath(job.id) } : undefined,
  };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mj-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function TextWithUsual({ value, lang }: { value: { text: string; usual: string | null }; lang: MarketLang }) {
  return (
    <>
      {fixedPhrase(value.text, lang)}
      {value.usual ? <span className="mj-usual"> {fixedPhrase(value.usual, lang)}</span> : null}
    </>
  );
}

/** Board 3: where the job is. Only the municipality is known, so the workplace itself is left to the interview. */
function WhereTheJobIs({ job, placeLine, lang }: { job: MarketSiteDetail; placeLine: string; lang: MarketLang }) {
  if (!job.map) return null;
  const t = MARKET_TEXTS[lang];
  return (
    <div className="card mj-where">
      <div className="mj-where-h">
        <h2 className="mj-h2">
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
      <p className="mj-where-t">
        {t.whereText(job.place ?? placeLine)}
      </p>
      <p className="mj-map-src">© Kartverket</p>
    </div>
  );
}

function SimilarJobs({ job, lang }: { job: MarketSiteDetail; lang: MarketLang }) {
  const similar = job.similar.filter((s: MarketSiteCard) => s.id !== job.id);
  if (similar.length === 0) return null;
  return (
    <section className="mj-sim" aria-labelledby="mj-sim-h">
      <h2 id="mj-sim-h" className="mj-h2">
        {MARKET_TEXTS[lang].moreJobs(tradeName(job.trade, lang).toLowerCase())}
      </h2>
      <div className="jgrid">
        {similar.map((card) => (
          <MarketJobCard key={card.id} card={card} privateTest={job.privateTest} lang={lang} />
        ))}
      </div>
    </section>
  );
}

export default async function MarketJobPage({ params, searchParams }: Props) {
  const { id } = await params;
  const lang = parseMarketLang((await searchParams).lang);
  const t = MARKET_TEXTS[lang];
  const found = await load(id);
  if (!found) notFound();
  const { job } = found;
  const v = marketCardView(job, false, lang);
  // ORDER 619: the employer's application page, else the advert; an ATS from before it sends only the advert.
  const applyUrl = job.applyUrl !== undefined ? job.applyUrl : job.checkSourceUrl;
  // ORDER 660: the legal minimum only in the small sentence, and only when RecOS confirmed the trade from the advert.
  const floorLaw = job.pay ? null : floorLawText(job.payFloor, lang);
  const badges = job.recruitmentOnly ? [...v.badges, { label: t.recruitment, tone: "navy" as const }] : v.badges;
  const tag = MARKET_LANG_TAG[lang];
  const top = (
    <div className="mj-top">
      <Link className="crumb" href={marketLangHref("/jobs", lang)}>
        <Icon name="back" />
        {t.openJobs}
      </Link>
      <MarketLanguageSwitch path={marketJobPath(job.id)} current={lang} />
    </div>
  );
  const tradeLine = tradeName(job.trade, lang);

  if (job.state === "closed") {
    return (
      <main className="ams page mjpage" lang={tag}>
        <MarketViewBeacon id={job.id} />
        <section className="dark band">
          <div className="w">
            {top}
            {job.privateTest ? <p className="mj-test">{t.privateTest}</p> : null}
            {/* ORDER 652: our id and the trade only; nothing of the advert stays once it closed at the source. */}
            <span className="eb">{tradeLine}</span>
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

  return (
    <main className="ams page mjpage" lang={tag}>
      <MarketViewBeacon id={job.id} />

      <section className="dark band">
        <div className="w">
          {top}
          {job.privateTest ? <p className="mj-test">{t.privateTest}</p> : null}
          <span className="eb">{tradeLine}</span>
          <h1>{v.title}</h1>
          {/* ORDER 660: the position as the employer named it, under our trade word. */}
          {v.advertTitle ? <p className="mj-advtitle">{v.advertTitle}</p> : null}
          <p className="mj-place">{v.placeLine}</p>
          {badges.length > 0 ? (
            <p className="mj-badges">
              {badges.map((b) => (
                <span key={b.label} className={`mj-badge ${b.tone}`}>
                  {b.label}
                </span>
              ))}
            </p>
          ) : null}
        </div>
      </section>

      <section className="sec">
        <div className="w mj-grid">
          <div className="mj-main">
            <div className="card mj-pay">
              <dl className="mj-payrow">
                <dt>{t.pay}</dt>
                {/* ORDER 660: without pay in the advert the headline is words; the legal minimum never stands here. */}
                <dd>{v.payStated ? v.pay : t.payAgreed}</dd>
              </dl>
              {!job.pay && job.payFloor && floorLaw ? (
                <p className="mj-floor">
                  {floorLaw} {t.source}{" "}
                  <a href={job.payFloor.source.url} target="_blank" rel="noopener noreferrer">
                    {floorSourceText(job.payFloor.source.text, lang)}
                  </a>
                  . {t.paySetter}
                </p>
              ) : !job.pay ? (
                <p className="mj-floor">{t.paySetter}</p>
              ) : null}
              <div className="mj-btns">
                <RecommendButton id={job.id} fit={job.fit} lang={lang} />
                {job.legalMinimum ? <CheckMyPayButton id={job.id} title={v.title} place={job.zone ? fixedPhrase(job.zone, lang) : job.place} minimum={job.legalMinimum} fit={job.fit} lang={lang} /> : null}
                {applyUrl ? <ApplyDirectButton id={job.id} url={applyUrl} lang={lang} /> : null}
              </div>
            </div>

            {/* ORDER 659: the employer's own words, in the language chosen at the top of the page. */}
            <AdvertText job={job} lang={lang} />

            <div className="card mj-gold">
              <h2 className="mj-h2">{t.goldTitle}</h2>
              <p>
                <b>{t.bigAdvantageLabel}</b> {t.bigAdvantage}
              </p>
              <p>
                <b>{t.guaranteeLabel}</b> {t.guarantee}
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
              <div className="mj-btns">
                <RecommendButton id={job.id} fit={job.fit} className="btn ghost" label={t.checkIfIFit} lang={lang} />
                <RecommendButton id={job.id} fit={job.fit} className="btn navy" lang={lang} />
              </div>
            </div>

            <WhereTheJobIs job={job} placeLine={v.placeLine} lang={lang} />

            <div className="card">
              <h2 className="mj-h2">{t.aboutJob}</h2>
              <dl className="mj-about">
                <Row label={t.housing}>
                  <TextWithUsual value={job.housing} lang={lang} />
                </Row>
                <Row label={t.travelToWork}>{fixedPhrase(job.travelToWork, lang)}</Row>
                <Row label={t.travelToNorway}>
                  <TextWithUsual value={job.travelToNorway} lang={lang} />
                </Row>
                <Row label={t.start}>{fixedPhrase(job.start, lang)}</Row>
                {job.employment ? <Row label={t.employment}>{fixedPhrase(job.employment, lang)}</Row> : null}
                <Row label={t.hours}>{fixedPhrase(job.hours, lang)}</Row>
                {v.applyBy ? <Row label={t.applyBy}>{v.applyBy}</Row> : null}
              </dl>
              <p className="mj-jobid">{t.jobIdFrom(job.id)}</p>
            </div>

            <SimilarJobs job={job} lang={lang} />

            <p className="mj-foot">
              <ReportAdvert id={job.id} lang={lang} />
            </p>
          </div>

          <aside className="mj-side" aria-label={t.actions}>
            <MarketActionRail id={job.id} title={v.title} lang={lang} />
          </aside>
        </div>
      </section>

      {/* Phone: Recommend me always in reach. */}
      <div className="jobbar">
        <span>
          {v.pay}
          <small>{v.placeLine}</small>
        </span>
        <RecommendButton id={job.id} fit={job.fit} lang={lang} />
      </div>
    </main>
  );
}
