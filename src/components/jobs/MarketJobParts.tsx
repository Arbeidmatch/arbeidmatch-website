import { MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { aboutRows } from "@/lib/market-jobs/pure";
import type { MarketSiteDetail } from "@/lib/market-jobs/types";

/**
 * ORDER 688: About the job. Rows that say the same sentence are one row whose
 * label names them all ("Housing, travel to work, travel to Norway: Discussed
 * at the interview"), with each small note once beside it; the kind of
 * employment never repeats the extent the Hours row states.
 */
export function AboutTheJob({
  job,
  lang,
}: {
  job: Pick<MarketSiteDetail, "id" | "housing" | "travelToWork" | "travelToNorway" | "start" | "employment" | "hours" | "applyBy" | "applyByDate">;
  lang: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  return (
    <div className="card">
      <h2 className="mj-h2">{t.aboutJob}</h2>
      <dl className="mj-about">
        {aboutRows(job, lang).map((row) => (
          <div key={row.label} className="mj-row">
            <dt>{row.label}</dt>
            <dd>
              {row.value}
              {row.notes.map((n) => (
                <span key={n} className="mj-usual">
                  {" "}
                  {n}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mj-jobid">{t.jobIdFrom(job.id)}</p>
    </div>
  );
}

/** The topic the course button opens the support form on; one of the form's own subjects. */
export const COURSE_TOPIC = "Norwegian courses";

/**
 * ORDER 688, step 13: on a job whose advert asks for Norwegian, one short box
 * under the pay card. Its button opens the site's existing support request
 * (the candidate Send a message form) with the topic set to Norwegian courses
 * and the job's ID carried along, so the request lands where those requests
 * land today, as one item. No school, no price, no address, no promise.
 */
export function NorwegianCourseBox({ job, lang }: { job: Pick<MarketSiteDetail, "id" | "norwegianRequired" | "englishWorks">; lang: MarketLang }) {
  if (job.norwegianRequired !== true || job.englishWorks) return null;
  const t = MARKET_TEXTS[lang];
  return (
    <div className="card mj-course">
      <p>{t.courseText}</p>
      <button type="button" className="btn ghost" data-sheet="message" data-sheet-set={`about=${COURSE_TOPIC};job=${job.id}`}>
        {t.courseButton}
      </button>
    </div>
  );
}
