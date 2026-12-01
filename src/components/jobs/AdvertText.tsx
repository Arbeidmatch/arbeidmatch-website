import { Icon } from "@/components/site/Icon";
import { MARKET_LANG_TAG, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { advertFor } from "@/lib/market-jobs/pure";
import type { MarketSiteDetail } from "@/lib/market-jobs/types";

/**
 * The employer's advert on a market job page (ORDER 659): what the employer
 * offers and asks for, and the work, in the language chosen once at the top of
 * the page. The Norwegian page shows the employer's own words under one line
 * that says so; the English and Romanian pages show the stored translation,
 * written about the employer in the third person, with the translation note
 * and the link to the source beside it. The advert keeps no choice of its own.
 */
export function AdvertText({
  job,
  lang,
}: {
  job: Pick<MarketSiteDetail, "id" | "requirements" | "tasks" | "gives" | "english" | "romanian" | "checkSourceUrl">;
  lang: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const { words, shown } = advertFor(job, lang);
  if (!words.requirements.length && !words.tasks.length && !words.gives.length) return null;
  const textLang = shown === "translation" ? MARKET_LANG_TAG[lang] : "nb";

  return (
    <div className="card mj-advert">
      {shown === "translation" ? (
        <p className="mj-adnote">
          {t.translationNote}
          {job.checkSourceUrl ? (
            <>
              {" "}
              <a href={job.checkSourceUrl} target="_blank" rel="noopener noreferrer">
                {t.checkSource}
              </a>
            </>
          ) : null}
        </p>
      ) : shown === "coming" ? (
        <p className="mj-adnote">{t.translationComing}</p>
      ) : (
        <p className="mj-adnote">{t.ownWords}</p>
      )}

      <div lang={textLang} className="mj-adbody">
        {words.gives.length > 0 ? (
          <section>
            <h2 className="mj-cap">{t.employerOffers}</h2>
            <ul className="mj-chips">
              {words.gives.map((g) => (
                <li key={g}>
                  <Icon name="check" />
                  {g}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {words.requirements.length > 0 ? (
          <section>
            <h2 className="mj-h2">{t.employerAsks}</h2>
            <ul className="req">
              {words.requirements.map((r) => (
                <li key={r}>
                  <Icon name="check" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {words.tasks.length > 0 ? (
          <section>
            <h2 className="mj-h2">{t.theWork}</h2>
            <ul className="mj-list">
              {words.tasks.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
