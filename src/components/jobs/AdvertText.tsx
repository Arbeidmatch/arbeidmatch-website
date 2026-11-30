"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/site/Icon";
import { MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { ADVERT_LANG_KEY, advertWordsFor, readAdvertChoice, type AdvertChoice } from "@/lib/market-jobs/pure";
import type { MarketSiteDetail } from "@/lib/market-jobs/types";

/**
 * The employer's advert on a market job page (ORDER 600): what you get, the
 * requirements and the tasks, in English by default on every page language,
 * with a switch to the original Norwegian. The translation note sits under the
 * switch, beside the text it qualifies, whenever the English is shown; it is
 * never behind a click. The choice is kept for the session.
 */
export function AdvertText({
  job,
  lang,
}: {
  job: Pick<MarketSiteDetail, "id" | "requirements" | "tasks" | "gives" | "english" | "checkSourceUrl">;
  lang: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const [choice, setChoice] = useState<AdvertChoice>("en");
  useEffect(() => {
    try {
      setChoice(readAdvertChoice(window.sessionStorage.getItem(ADVERT_LANG_KEY)));
    } catch {
      // A browser that refuses storage keeps the default, English.
    }
  }, []);
  function pick(next: AdvertChoice) {
    setChoice(next);
    try {
      window.sessionStorage.setItem(ADVERT_LANG_KEY, next);
    } catch {
      // Not kept for the session; the page still switches.
    }
  }
  const { words, showing, englishReady } = advertWordsFor(job, choice);
  if (!words.requirements.length && !words.tasks.length && !words.gives.length) return null;
  const textLang = showing === "en" ? "en" : "nb";

  return (
    <div className="card mj-advert">
      <div className="mj-adlang" role="group" aria-label={t.advertTextLanguage}>
        <button type="button" aria-pressed={showing === "en"} disabled={!englishReady} onClick={() => pick("en")}>
          {t.advertEnglish}
        </button>
        <button type="button" aria-pressed={showing === "no"} onClick={() => pick("no")}>
          {t.advertNorwegian}
        </button>
      </div>
      {showing === "en" ? (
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
      ) : !englishReady ? (
        <p className="mj-adnote">{t.translationComing}</p>
      ) : null}

      <div lang={textLang} className="mj-adbody">
        {words.gives.length > 0 ? (
          <section>
            <h2 className="mj-cap">{t.whatYouGet}</h2>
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
            <h2 className="mj-h2">{t.requirements}</h2>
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
            <h2 className="mj-h2">{t.tasks}</h2>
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
