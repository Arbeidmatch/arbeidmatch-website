import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobPostingJsonLd } from "@/components/seo/JobPostingJsonLd";
import { JobBackLink } from "@/components/jobs/JobBack";
import { ApplyGateButton } from "@/components/jobs/ApplyGateButton";
import { NorwegianCourseBox } from "@/components/jobs/MarketJobParts";
import { JobPageEngagement } from "@/components/jobs/JobEngagement";
import { Icon } from "@/components/site/Icon";
import {
  fetchPublicJob,
  jobCardImage,
  jobReference,
  jobUrl,
  rateLine,
  type PublicJobDetail,
} from "@/lib/jobs-fetch";
import { applyNextStep, contractLabel, hiringModelLabel, type HiringModel } from "@/lib/job-contract";
import { LANGUAGE_LABELS, splitJobAdvertLanguages } from "@/lib/job-advert-languages";
import { roleWithoutCity } from "@/lib/job-title";
import { startDateText } from "@/lib/start-date-text";
import { langForPath, type PageLang } from "@/lib/pageLang";
import { getBoard, jobPageLinks, listFacets } from "@/lib/jobs-facets";
import { advertOpening, fitDescription, fitTitle } from "@/lib/seo/meta-length";
import { LIST_TEXTS, MARKET_TEXTS } from "@/lib/market-jobs/i18n";
import { ownPayLine } from "@/lib/market-jobs/pay-line";
import { candidateRegisterHref } from "@/lib/candidateGate";
import { CANDIDATE_PORTAL_LOGIN_ABSOLUTE_URL } from "@/lib/candidatePortal";
import { SHARE_HEIGHT, SHARE_WIDTH, shareInputs, shareVersion } from "@/lib/share-picture/glimt-share";

/**
 * The advert itself, on our own site.
 *
 * HIS INSTRUCTION, 3 September 2026: "eu nu vreau sa expun ats ul ci websiteul
 * vreau sa fie public." Until this page existed, a card on the front page opened
 * `ats.arbeidmatch.no/jobs/public/<slug>`, so the address a stranger read was
 * the ATS, and everything we had written about a job - who employs the person,
 * what the job asks of them, the marked photograph, the structured data - lived
 * on a page that is now closed to search engines.
 *
 * The chain is now: this site's front page, this page, then the application in
 * RecOS (/candidate/apply). Nothing goes to jobs.arbeidmatch.no any more (ORDER 47,
 * 5 October 2026: "lucram numai prin recos"). There is a page of ours between
 * the list and the application, which
 * is where we can say who will pay the person and what the job requires before
 * they spend twenty minutes on a form.
 *
 * `/stilling/` and not `/jobs/<slug>`, because `/jobs/[...facet]` already owns
 * that segment for the trade and town pages and Next cannot hold two different
 * dynamic names at one level.
 *
 * HIS CORRECTION, 6 September 2026: "e inacceptabil sa fie public asa ceva."
 * He was right, and the fault was a surface, not a taste. This page was written
 * in the front page's palette - `text-navy` headings, `#555` body, `#E2E5EA`
 * rules - but never got the front page's white sheet, so all of it landed
 * straight on the site's navy body. The title, the pay, the place, every
 * requirement and every chip were #0D1B2A on #0D1B2A: a contrast ratio of 1.00,
 * which is to say the job title was not on the page at all. What was left
 * readable sat at 1.9:1, under half the 4.5:1 a body of text has to clear.
 *
 * So the sheet is here now, and the layout was rebuilt on top of it rather than
 * recoloured: a navy band that carries on from the navbar and holds the title,
 * the photograph and the three facts a tradesman decides on, then a white sheet
 * with the advert on the left and the pay, the terms and the button standing
 * beside it the whole way down. `.am-prose` in globals.css is the other half:
 * the advert body arrives as h2/p/ul that nothing had styled since preflight
 * stripped the browser's defaults, so every advert read as one grey block.
 */

const SITE = "https://www.arbeidmatch.no";

/** og:locale for the page's language (ORDER 1066). */
const OG_LOCALE: Record<PageLang, string> = { en: "en_GB", nb: "nb_NO", ro: "ro_RO", pl: "pl_PL" };

/**
 * Rendered per request, for the same measured reason as the facet pages: the
 * Vercel build cannot reach ats.arbeidmatch.no, so anything generated at build
 * time bakes in a failed fetch and serves it until something replaces it.
 */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

/**
 * Who employs the person, in the reader's terms, or null when nobody has said.
 *
 * Two arrangements wear the same shape on a job board and are not the same
 * thing: we employ the person and hire them in, which is why those clients sign
 * a timesheet every week, or the client employs and we found them. It decides
 * who pays him, so it is never guessed. The ATS resolves it once, on the row,
 * and sends the answer; this only puts it into a sentence.
 */
function hiringModel(job: PublicJobDetail): HiringModel {
  return job.engagement ?? (job.engagement_model as HiringModel | undefined) ?? null;
}

function companyName(job: PublicJobDetail): string | null {
  const company = job.project?.company;
  const one = Array.isArray(company) ? company[0] : company;
  const name = one?.name?.trim();
  return name || null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const job = await fetchPublicJob(slug);
  if (!job) return { title: { absolute: "Stilling | ArbeidMatch" } };

  const where = (job.location ?? "").trim();
  // The job's own search text first, written in the ATS since 11 September
  // 2026; what this page built before is the fallback.
  const ownTitle = (job.seo_title ?? "").trim();
  const ownDescription = (job.seo_description ?? "").trim();
  /**
   * THE CITY ONCE (REPAIR R27 addendum, 4 October 2026). A quick job's title
   * is already "Flislegger - Trondheim", and this appended " in Trondheim",
   * so the tab, the search result and the Facebook link preview all read
   * "Flislegger - Trondheim in Trondheim | ArbeidMatch".
   */
  const role = roleWithoutCity(job.title, where);
  // ORDER 713: whole in a search result (60 characters), the brand dropped first.
  const title = fitTitle(ownTitle || (where ? `${role} in ${where} | ArbeidMatch` : `${role} | ArbeidMatch`));
  // The fallback said only "Flislegger - Trondheim, Trondheim" (47 characters,
  // 16 October 2026): the role, the place and the rate once, then what applies
  // to every advert on the board.
  const rate = rateLine(job);
  // The advert's own opening and its rate, when the job has no search text of its own.
  const opening = advertOpening(job.description);
  const description = fitDescription(
    ownDescription ||
    (opening ? [opening, rate ? `${rate}.` : ""].filter(Boolean).join(" ") : "") ||
    `${[where ? `${role} in ${where}, Norway` : `${role} in Norway`, rate].filter(Boolean).join(", ")}. Open position for EU/EEA tradespeople with a trade certificate or proven experience. Apply online.`,
  );
  const url = `${SITE}/stilling/${encodeURIComponent(slug)}`;
  // ORDER 953: the link card's picture in the Glimt look, read from the same board row Glimt draws.
  const board = await getBoard().catch(() => null);
  const boardJob = board?.jobs.find((j) => j.public_slug === job.public_slug) ?? null;
  const shareUrl = `${url}/share-image?v=${shareVersion(shareInputs(job, boardJob))}`;
  const shareImage = { url: shareUrl, width: SHARE_WIDTH, height: SHARE_HEIGHT, type: "image/png", alt: title };

  return {
    // Absolute: the layout's "%s | ArbeidMatch" template was adding a second
    // "| ArbeidMatch" to a title that already ends with one.
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    // ORDER 953: the wide 1200x630 Glimt picture (share-image/route.tsx), with its size.
    openGraph: {
      title,
      description,
      url,
      type: "article",
      siteName: "ArbeidMatch",
      locale: OG_LOCALE[langForPath(`/stilling/${slug}`)],
      images: [shareImage],
    },
    twitter: { card: "summary_large_image", title, description, images: [shareImage] },
  };
}

export default async function StillingPage({ params }: Props) {
  const { slug } = await params;
  const job = await fetchPublicJob(slug);
  // A closed advert, a wrong address and an ATS that did not answer all arrive
  // here the same way, and a 404 is the honest answer to all three. A page that
  // renders an error where the job should be reads as us having lost it.
  if (!job) notFound();

  // ORDER 713: the trade and town pages and three other open adverts, from the same board the lists read. Never fatal.
  const links = await Promise.all([listFacets(), getBoard()])
    .then(([facets, board]) => jobPageLinks(job, facets, board?.jobs ?? []))
    .catch(() => ({ trade: null, town: null, related: [] }));

  const contract = contractLabel(job.employment_type);
  const model = hiringModel(job);
  const employer = hiringModelLabel(model);
  // Who decides next depends on who the employer is (applyNextStep).
  const nextStep = applyNextStep(model);
  const company = job.public_show_company ? companyName(job) : null;
  const rate = rateLine(job);
  const where = (job.location ?? "").trim() || (job.country ?? "").trim() || "Norway";
  const trade = (job.category ?? "").trim();
  const reference = jobReference(job);
  const required = (job.requirements ?? []).filter((r) => r.required);
  const preferred = (job.requirements ?? []).filter((r) => !r.required);
  const certificates = (job.required_certificates ?? []).filter(Boolean);
  // Norwegian and English, when the advert was written with both (R29).
  const halves = splitJobAdvertLanguages(job.description_html);
  const skills = (job.skills_required ?? []).filter(Boolean);
  // Apply opens the sign-in or create-profile window with the consent box first (17 September 2026).
  // consent=1 carries only the processing consent; the privacy notice is acknowledged, never accepted,
  // and no Terms are accepted by an applicant (legal review, 25 September 2026).
  const portalQuery = new URLSearchParams({
    next: `/candidate/apply/${slug}`,
    consent: "1",
    source: `job:${slug}`,
  }).toString();
  // The sign-in is on this site since ORDER 426; RecOS opens the session behind it.
  const loginHref = `${CANDIDATE_PORTAL_LOGIN_ABSOLUTE_URL}?${portalQuery}`;
  // A new profile is made only on the one entry gate (ORDER 396), carrying the advert it came from.
  // ORDER 672, F8: Create my profile carries the apply page too, so the finished profile lands back on this job.
  const registerHref = candidateRegisterHref(`job:${slug}`, { next: `/candidate/apply/${slug}` });

  // The bar on every posting: a diploma or documented equivalent experience,
  // never a beginner. The electricians say DSB instead, because for them the
  // certificate is the law's and not ours. Same rule as the card on the board.
  const certificate = job.public_requires_dsb || job.industry === "electrical" ? "DSB certified" : "Trade certificate";

  // Every one of these is read off a column: nothing here is inferred from the
  // advert body, which is written by a generator and has been wrong.
  const terms: Array<{ label: string; value: string }> = [
    { label: "Pay", value: ownPayLine(rate, LIST_TEXTS.en) },
    { label: "Contract", value: contract ?? "Not stated" },
    { label: "Employer", value: employer ?? "Not stated" },
    { label: "Where", value: where },
  ];
  if (job.start_date_text?.trim()) terms.push({ label: "Start", value: startDateText(job.start_date_text) });
  if (job.rotation?.trim()) terms.push({ label: "Rotation", value: job.rotation.trim() });
  if (job.shift_type?.trim()) terms.push({ label: "Shift", value: job.shift_type.trim() });
  if (job.hours_per_week) terms.push({ label: "Hours", value: `${job.hours_per_week} per week` });
  // The sentence comes from the ATS already written; see PublicJob.accommodation.
  const accommodationValue = job.accommodation?.label?.trim();
  if (accommodationValue) terms.push({ label: "Accommodation", value: accommodationValue });
  const travelValue = job.travel?.label?.trim();
  if (travelValue) terms.push({ label: "Travel", value: travelValue });

  // ORDER 295, stage 3 (the approved mockup of 15 November 2026): the title,
  // the facts as a grid under it and the advert's own photo beside them, then
  // what the job asks and the advert. ORDER 602 (his words, 30 November 2026:
  // "nu se vad si cate vizualizari au, distribuire etc") showed the views, likes
  // and shares; since 16 December 2026 they are buttons on the photo's right.
  const gridOrder = ["Pay", "Where", "Hours", "Start", "Contract", "Employer"];
  const ordered = [...terms].sort((a, b) => {
    const ia = gridOrder.indexOf(a.label);
    const ib = gridOrder.indexOf(b.label);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const facts = ordered.slice(0, 6);
  const moreFacts = ordered.slice(6);
  const applyClass = "btn gold";
  // ORDER 602: English first, with the Norwegian trade name beside it.
  const title = (job.title_en ?? "").trim() || job.title;
  const tradeNo = (job.trade_no ?? "").trim();

  return (
    <article className="ams page jobpage" lang="en">
      <JobPostingJsonLd jobs={[job]} />

      <section className="dark band">
        <div className="w">
          <JobBackLink className="crumb" href="/jobs">
            <Icon name="back" />
            Open jobs
          </JobBackLink>
          <div className="band-g">
            <div>
              <span className="eb">{[company, trade].filter(Boolean).join(" · ") || "Open position"}</span>
              <h1>{title}</h1>
              {tradeNo && tradeNo !== title ? (
                <p className="jp-no">
                  Norwegian: <span lang="nb">{tradeNo}</span>
                </p>
              ) : null}
              {job.public_requires_norwegian === true ? (
                <p className="mj-badges">
                  <span className="mj-badge navy">{MARKET_TEXTS.en.norwegianRequired}</span>
                </p>
              ) : null}
              <dl className="fgrid">
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt>
                      <span>{f.label}</span>
                    </dt>
                    <dd>
                      <b className={f.label === "Pay" ? "gold" : undefined}>{f.value}</b>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="fref">
                {reference ? `Reference ${reference}. ` : ""}
                {certificate}. Open to EU and EEA citizens with a passport or national ID card.
              </p>
              <div className="apply-row">
                <ApplyGateButton loginHref={loginHref} registerHref={registerHref} slug={slug} jobTitle={job.title} className={applyClass} />
                <p>{nextStep}</p>
              </div>
            </div>
            {/* The drawn card repeats the title beside it and a 4:3 crop cuts its words: only a photograph is shown here. */}
            {job.image_kind === "card" ? null : (
              <div className="jp-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="ph" style={{ aspectRatio: "4 / 3", objectPosition: "50% 28%" }} src={jobCardImage(job)} alt="" />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="sec">
        {/* His words, 17 December 2026: the views, Like, Share and Save stand beside the advert's details,
            on its right, and stay in sight while the details are read; never on the photo. */}
        <JobPageEngagement
          id={job.id}
          title={title}
          path={`/stilling/${encodeURIComponent(slug)}`}
          initial={{ views: job.public_views ?? 0, likes: job.public_likes ?? 0, shares: job.public_shares ?? 0 }}
          photo={null}
          apart
          place={where}
          pay={rate}
          loginHref={loginHref}
          registerHref={registerHref}
        />
        <div className="w">
          <div className="advert">
            {moreFacts.length > 0 ? (
              <div className="card">
                <h2 className="h4">More about the job</h2>
                <dl className="kv">
                  {moreFacts.map((term) => (
                    <div key={term.label}>
                      <dt>{term.label}</dt>
                      <dd>{term.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}

            {/* What the job asks of the reader, before they spend twenty
                minutes on a form. The questions are set on the advert in the
                ATS; this is the one place a candidate can read them. */}
            {required.length > 0 || preferred.length > 0 ? (
              <div className="card">
                <h2 className="h4">What you need for this job</h2>
                {required.length > 0 ? (
                  <ul className="req">
                    {required.map((r) => (
                      <li key={r.prompt}>
                        <Icon name="check" />
                        <span>{r.prompt}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {preferred.length > 0 ? (
                  <>
                    <h3 className="eb" style={{ marginTop: 18 }}>
                      Helps, but not required
                    </h3>
                    <ul className="req">
                      {preferred.map((r) => (
                        <li key={r.prompt} className="opt">
                          <Icon name="plus" />
                          <span>{r.prompt}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            ) : null}

            {/*
              HIS DECISION, 4 October 2026: both languages of the advert on the
              page, Norwegian first, with nothing to press. The HTML is
              sanitised once, in the ATS; `.am-prose` styles it.
            */}
            {halves ? (
              <div className="halves">
                {([
                  ["no", LANGUAGE_LABELS.no, halves.no],
                  ["en", LANGUAGE_LABELS.en, halves.en],
                ] as const).map(([code, label, body]) => (
                  <section key={code} id={`advert-${code}`} lang={code === "no" ? "nb" : "en"} className="card" style={{ scrollMarginTop: 96 }}>
                    <span className="lab">{label}</span>
                    <div className="am-prose" dangerouslySetInnerHTML={{ __html: body }} />
                  </section>
                ))}
              </div>
            ) : job.description_html ? (
              <div className="card">
                <div className="am-prose" dangerouslySetInnerHTML={{ __html: job.description_html }} />
              </div>
            ) : null}

            {certificates.length > 0 || skills.length > 0 ? (
              <div className="card">
                <h2 className="h4">{certificates.length > 0 ? "Certificates and skills" : "Skills"}</h2>
                <ul className="chips">
                  {[...certificates, ...skills].map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* His word, 19 December 2026: a job that asks for Norwegian offers the course, as on a public advert. */}
            <NorwegianCourseBox job={{ id: reference || slug, norwegianRequired: job.public_requires_norwegian === true, englishWorks: false }} lang="en" />

            {/* The button again at the foot of the advert, for the reader who
                got here by reading rather than by deciding at the top. */}
            <div className="apply-row foot">
              <ApplyGateButton loginHref={loginHref} registerHref={registerHref} slug={slug} jobTitle={job.title} className={applyClass} />
              <p>
                Not the right one? <Link href="/jobs">See every open job</Link>.
              </p>
            </div>

            {links.trade || links.town || links.related.length > 0 ? (
              <nav className="card" aria-label="More jobs">
                <h2 className="h4">More jobs</h2>
                {links.trade || links.town ? (
                  <ul className="chips">
                    {links.trade ? (
                      <li>
                        <Link href={links.trade.href}>{links.trade.label} jobs</Link>
                      </li>
                    ) : null}
                    {links.town ? (
                      <li>
                        <Link href={links.town.href}>Jobs in {links.town.label}</Link>
                      </li>
                    ) : null}
                  </ul>
                ) : null}
                {links.related.length > 0 ? (
                  <ul className="req">
                    {links.related.map((r) => (
                      <li key={r.id}>
                        <Icon name="arrow" />
                        <Link href={jobUrl(r) ?? "/jobs"}>{(r.title_en ?? "").trim() || r.title}</Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </nav>
            ) : null}
          </div>
        </div>
      </section>

      {/* Phone: pay and Apply always in reach. */}
      <div className="jobbar">
        {/* His words, 21 December 2026: Back in reach on a phone without covering the advert, so it sits in the bar. */}
        <JobBackLink className="job-fab" href="/jobs" aria-label="Back to open jobs">
          <Icon name="back" />
        </JobBackLink>
        <span>
          {ownPayLine(rate, LIST_TEXTS.en)}
          <small>{where}</small>
        </span>
        <ApplyGateButton loginHref={loginHref} registerHref={registerHref} slug={slug} jobTitle={job.title} className={applyClass} />
      </div>
    </article>
  );
}
