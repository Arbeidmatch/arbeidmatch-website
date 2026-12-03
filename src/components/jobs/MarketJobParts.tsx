import { PayQuestions } from "@/components/jobs/MarketJobClient";
import { MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { keyFactRows, minimumAnswer, typicalAnswer } from "@/lib/market-jobs/pure";
import type { MarketSiteDetail } from "@/lib/market-jobs/types";

/**
 * ORDER 694: Key facts, the first card under the band. One fact a row, label
 * left and value right: Pay, Housing, Start, Employment, Hours, Language,
 * Positions, Apply by, Travel. Rows that say the same sentence are one row
 * (ORDER 688). Under the pay, the two questions; their answers stay closed
 * until pressed, so the long sentences are no longer always on screen.
 */
export function KeyFacts({
  job,
  pay,
  lang,
}: {
  job: Pick<
    MarketSiteDetail,
    | "id"
    | "trade"
    | "pay"
    | "payFloor"
    | "typical"
    | "housing"
    | "travelToWork"
    | "travelToNorway"
    | "start"
    | "employment"
    | "hours"
    | "applyBy"
    | "applyByDate"
    | "englishWorks"
    | "norwegianRequired"
    | "positions"
  >;
  pay: string;
  lang: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  return (
    <div className="card mj-facts-card">
      <h2 className="mj-h2">{t.keyFacts}</h2>
      <dl className="mj-facts">
        <div className="mj-row mj-payr">
          <dt>{t.pay}</dt>
          <dd>
            <span className="mj-payv">{pay}</span>
            <PayQuestions minimum={minimumAnswer(job, lang)} typical={typicalAnswer(job, lang)} lang={lang} />
          </dd>
        </div>
        {keyFactRows(job, lang).map((row) => (
          <div key={row.label} className="mj-row">
            <dt>{row.label}</dt>
            <dd>
              {row.value}
              {row.notes.map((n) => (
                <small key={n} className="mj-usual">
                  {n}
                </small>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The topic the course button opens the support form on; one of the form's own subjects. */
export const COURSE_TOPIC = "Norwegian courses";

/**
 * ORDER 688, step 13: on a job whose advert asks for Norwegian, one short box.
 * Its button opens the site's existing support request (the candidate Send a
 * message form) with the topic set to Norwegian courses and the job's ID
 * carried along, so the request lands where those requests land today, as one
 * item. No provider, no price, no address, no promise. ORDER 694: one line and
 * one button; the courses are online.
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
