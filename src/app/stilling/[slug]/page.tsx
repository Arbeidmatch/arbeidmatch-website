import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobPostingJsonLd } from "@/components/seo/JobPostingJsonLd";
import { JobBackLink } from "@/components/jobs/JobBack";
import { ApplyGateButton } from "@/components/jobs/ApplyGateButton";
import { NorwegianCourseBox } from "@/components/jobs/MarketJobParts";
import { JobPageEngagement } from "@/components/jobs/JobEngagement";
import { JdAdvert } from "@/components/job-detail/JdAdvert";
import { JdHelpbar, JdMoreJobs, NorwayFlag, moreJobRows, ownTrade } from "@/components/job-detail/JdMoreJobs";
import { JdPopups } from "@/components/job-detail/JdPopups";
import { JdAlertsButton, JdRail, JdSeeOnMap } from "@/components/job-detail/JdRail";
import { fetchPublicJob, jobCardImage, jobReference, rateLine, type PublicJobDetail } from "@/lib/jobs-fetch";
import { contractLabel, type HiringModel } from "@/lib/job-contract";
import { roleWithoutCity } from "@/lib/job-title";
import { startDateText } from "@/lib/start-date-text";
import { langForPath, type PageLang } from "@/lib/pageLang";
import { getBoard, jobPageLinks, listFacets } from "@/lib/jobs-facets";
import { advertOpening, fitDescription, fitTitle } from "@/lib/seo/meta-length";
import { LIST_TEXTS } from "@/lib/market-jobs/i18n";
import { ownPayLine } from "@/lib/market-jobs/pay-line";
import { fetchMarketJobs } from "@/lib/market-jobs/fetch";
import { ownOpening } from "@/lib/job-detail/advert-payload";
import { wholeEnglishAdvert } from "@/lib/job-detail/advert-split";
import { openingText } from "@/lib/job-detail/advert-split";
import { placePoint } from "@/lib/job-detail/places";
import { JD_TEXTS, OWN_HOW_STEPS } from "@/lib/job-detail/texts";
import { candidateRegisterHref } from "@/lib/candidateGate";
import type { JobFacts } from "@/lib/help-chat/answer";
import { helpChatOnForRequest } from "@/lib/help-chat/switch";
import { CANDIDATE_PORTAL_LOGIN_ABSOLUTE_URL } from "@/lib/candidatePortal";
import { SHARE_HEIGHT, SHARE_WIDTH, shareInputs, shareVersion } from "@/lib/share-picture/glimt-share";
import "../../job-detail.css";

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

/**
 * ORDER 1285 (the approved mockup of 23 December 2026, docs/mockups/job-detail-2026-12-23): the hero with the
 * role only, the facts as drawn, the advert's opening with View more, How it works and Where the job is, More
 * jobs of the trade, the Contact us block at the top of the footer, the Glimt rail and the fixed Apply band.
 */
export default async function StillingPage({ params }: Props) {
  const { slug } = await params;
  const job = await fetchPublicJob(slug);
  // A closed advert, a wrong address and an ATS that did not answer all arrive
  // here the same way, and a 404 is the honest answer to all three. A page that
  // renders an error where the job should be reads as us having lost it.
  if (!job) notFound();

  const t = JD_TEXTS.en;
  const model = hiringModel(job);
  const company = job.public_show_company ? companyName(job) : null;
  const rate = rateLine(job);
  const location = (job.location ?? "").trim();
  const rawCountry = (job.country ?? "").trim();
  const country = !rawCountry || rawCountry.toUpperCase() === "NO" ? "Norway" : rawCountry;
  const where = location || country;
  const reference = jobReference(job);
  const trade = ownTrade(job);

  // ORDER 713 links and, ORDER 1285 DO 14, More jobs of the same trade: our jobs, then market adverts. Never fatal.
  const [facets, board, market, chatOn] = await Promise.all([
    listFacets().catch(() => null),
    getBoard().catch(() => null),
    fetchMarketJobs(null, 300).catch(() => null),
    helpChatOnForRequest().catch(() => false),
  ]);
  const links = facets ? jobPageLinks(job, facets, board?.jobs ?? []) : { trade: null, town: null };
  const rows = moreJobRows({ trade, exceptSlug: job.public_slug, own: board?.jobs ?? [], market: market?.jobs ?? [] });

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

  // DO 2, his words of 23 December 2026: "sa nu mai fie orasul langa rol la joburile de la arbeidmatch".
  const title = roleWithoutCity((job.title_en ?? "").trim() || job.title, location);
  const tradeNo = roleWithoutCity((job.trade_no ?? "").trim(), location);
  const sector = (job.category ?? "").trim();
  const employedBy = model === "staffing" ? "Employed by ArbeidMatch" : model === "recruitment" ? "Employed by network partner" : null;
  const kicker = [company ?? (sector ? sector.charAt(0).toUpperCase() + sector.slice(1) : null), employedBy].filter(Boolean).join(" · ");

  // DO 3: the facts as drawn; a fact the advert does not hold says so, never a guess.
  const point = placePoint(location);
  const facts: Array<{ label: string; value: string; small?: React.ReactNode }> = [
    { label: "Hours", value: job.hours_per_week ? `${job.hours_per_week} per week` : t.notSpecified },
    { label: "Start", value: job.start_date_text?.trim() ? startDateText(job.start_date_text) : t.notSpecified },
    { label: "Contract", value: model === "recruitment" ? "Set by the employer" : (contractLabel(job.employment_type) ?? t.notSpecified) },
    model === "staffing"
      ? { label: "Employer", value: "ArbeidMatch employs you directly", small: "Staffing: we place you with the client" }
      : model === "recruitment"
        ? { label: "Employer", value: "Our client employs you", small: "Recruitment: we present you to the client" }
        : { label: "Employer", value: t.notSpecified },
    { label: "Who can apply", value: "EU and EEA citizens", small: "With a passport or national ID card" },
    { label: "Where", value: where, small: point ? <JdSeeOnMap /> : undefined },
  ];

  // DO 4 and 5: the first HTML and the structured data hold the opening only; View more loads the rest.
  const opening = ownOpening(job);
  const openingHtml = opening ? `<p>${openingText(opening).replace(/</g, "&lt;")}</p>` : null;
  // His decision, 23 December 2026: the whole advert only for Google. The page keeps the opening with View more
  // (ORDER 1285); the structured data carries the whole English advert, the same for every visitor (never a
  // Googlebot-only answer, which Google calls cloaking). Assistant crawlers stay off /stilling/ in robots.txt.
  // The English half exactly as RecOS stores it, never re-cut: the page's opening/rest split drops text on some adverts.
  const ldJob: PublicJobDetail = { ...job, description_html: wholeEnglishAdvert(job.description_html) || openingHtml };
  const steps = model ? OWN_HOW_STEPS[model].en : null;
  const contactPreset = `about=My application${reference ? `;job=${reference}` : ""}`;
  const chips = [
    links.trade ? { href: links.trade.href, label: `${links.trade.label} jobs` } : null,
    links.town ? { href: links.town.href, label: `Jobs in ${links.town.label}` } : null,
    { href: "/jobs", label: "See every open job" },
  ].filter((c): c is { href: string; label: string } => c !== null);
  const photo = job.image_kind === "card" ? null : jobCardImage(job);
  // ORDER 1287, DO 2: the Help chat answers from the facts this page prints, and from nothing else.
  const chatFacts: JobFacts = {
    kind: "own",
    model,
    pay: rate,
    housing: job.accommodation?.label?.trim() || null,
    travel: job.travel?.label?.trim() || null,
    hours: job.hours_per_week ? `${job.hours_per_week} hours per week` : null,
    start: job.start_date_text?.trim() ? startDateText(job.start_date_text) : null,
    contract: model === "recruitment" ? "set by the employer" : (contractLabel(job.employment_type) ?? null),
    where: [location, country].filter(Boolean).join(", ") || null,
    norwegianRequired: job.public_requires_norwegian === true,
    englishWorks: false,
  };

  return (
    <article className="ams jd" data-kind="own" lang="en">
      <JobPostingJsonLd jobs={[ldJob]} />

      {/* DO 9: views, like, share and save in the Glimt rail, the Help chat button last. */}
      <JdRail>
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
      </JdRail>

      <section className="jd-hero">
        <div className="jd-wrap">
          <div className={`jd-hgrid${photo ? "" : " nophoto"}`}>
            <div>
              {kicker ? <p className="jd-kicker">{kicker}</p> : null}
              <h1>{title}</h1>
              {tradeNo && tradeNo.toLowerCase() !== title.toLowerCase() ? (
                <p className="jd-no">
                  Norwegian: <span lang="nb">{tradeNo}</span>
                </p>
              ) : null}
              <p className="jd-place">
                {country === "Norway" ? <NorwayFlag /> : null}
                <span>{[location, country].filter(Boolean).join(", ")}</span>
              </p>
              <p className="jd-sal">{ownPayLine(rate, LIST_TEXTS.en)}</p>
            </div>
            {photo ? (
              <div className="jd-photo">
                {/* DO 2: the whole photo in its own proportions, never cropped. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="jd-wrap jd-body">
        <main>
          <section className="jd-sec" id="jd-facts">
            <h2>{t.jobDetails}</h2>
            <dl className="jd-dl">
              {facts.map((f) => (
                <div key={f.label} style={{ display: "contents" }}>
                  <dt>{f.label}</dt>
                  <dd>
                    {f.value}
                    {f.small ? <small>{f.small}</small> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <JdAdvert
            kind="own"
            refId={slug}
            note={
              // DO 8: the note under View more; its link opens the message form about the application, this job prefilled.
              <p className="jd-nohear">
                Not heard from us after you applied?{" "}
                <button type="button" className="jd-lnk" data-sheet="message" data-sheet-set={contactPreset}>
                  Contact us
                </button>{" "}
                and we tell you where your application stands.
              </p>
            }
            howItWorks={
              steps ? (
                <details className="jd-acc how">
                  <summary>{t.howItWorks}</summary>
                  <ol>
                    {steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </details>
              ) : null
            }
          >
            {opening?.heading ? <h2>{opening.heading}</h2> : null}
            {opening ? <p>{opening.paragraph}</p> : null}
          </JdAdvert>

          {/* His word, 19 December 2026: a job that asks for Norwegian offers the course, as on a public advert. */}
          {job.public_requires_norwegian === true ? (
            <section className="jd-sec">
              <NorwegianCourseBox job={{ id: reference || slug, norwegianRequired: true, englishWorks: false }} lang="en" />
            </section>
          ) : null}

          <section className="jd-sec">
            <div className="jd-meta-line">
              <span>{reference ? `Reference ${reference}` : ""}</span>
              <a href="/jobs">See every open job</a>
            </div>
          </section>
        </main>
      </div>

      <JdMoreJobs heading={trade ? `More ${trade.toLowerCase()} jobs` : "More jobs"} rows={rows} chips={chips} />

      <JdHelpbar preset={contactPreset} />

      {/* DO 10: the fixed band: alerts, the line, Back to the list as it was left, and Apply. */}
      <div className="jd-pbar own">
        <div className="jd-pin">
          <JdAlertsButton />
          <p className="pt">We recruit continuously for these positions.</p>
          <JobBackLink className="jd-btn ghost bk" href="/jobs" aria-label={t.backLabel}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 6-6 6 6 6" />
            </svg>
            <span>{t.back}</span>
          </JobBackLink>
          <ApplyGateButton loginHref={loginHref} registerHref={registerHref} slug={slug} jobTitle={job.title} className="jd-btn gold" label="Apply" />
        </div>
      </div>

      <JdPopups kind="own" trade={trade} city={point?.name ?? null} refId={reference ?? ""} contactPreset={contactPreset} chat={{ on: chatOn, facts: chatFacts }} />
    </article>
  );
}
