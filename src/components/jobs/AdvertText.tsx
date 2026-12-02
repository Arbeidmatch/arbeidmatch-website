import { Icon } from "@/components/site/Icon";
import { MARKET_LANG_TAG, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { advertFor, isEmptyAdvert } from "@/lib/market-jobs/pure";
import type { MarketSiteDetail } from "@/lib/market-jobs/types";

/**
 * The employer's advert on a market job page (ORDER 659): what the employer
 * offers and asks for, and the work, in the language chosen once at the top of
 * the page. The Norwegian page shows the employer's own words under one line
 * that says so; the English and Romanian pages show the stored translation,
 * written about the employer in the third person, with the translation note
 * and the link to the source beside it. The advert keeps no choice of its own.
 *
 * ORDER 660: the whole advert. The employer's introduction stands first, and
 * under each heading the employer's paragraphs come before the list items, as
 * the advert wrote them.
 *
 * ORDER 688: no line ever says a translation is missing or on its way. The
 * translation note stands only over words translated from the language the
 * employer wrote in; "the employer's own words" only over the employer's own
 * Norwegian; an advert shown in the language it was written in has no line.
 * The body's lang is the language of the words shown.
 */
export function AdvertText({
  job,
  lang,
}: {
  job: Pick<MarketSiteDetail, "id" | "requirements" | "tasks" | "gives" | "prose" | "english" | "romanian" | "checkSourceUrl" | "norwegianRequired" | "advertLanguage">;
  lang: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const { words, wordsLang, note } = advertFor(job, lang);
  if (isEmptyAdvert(words)) return null;
  const textLang = MARKET_LANG_TAG[wordsLang];
  // Our own headings stay in the page's language inside the advert's body.
  const pageLang = MARKET_LANG_TAG[lang];
  const prose = words.prose ?? { about: [], tasks: [], requirements: [], gives: [] };

  return (
    <div className="card mj-advert">
      {note === "translation" || note === "translationOther" ? (
        <p className="mj-adnote">
          {note === "translation" ? t.translationNote : t.translationNoteOther}
          {job.checkSourceUrl ? (
            <>
              {" "}
              <a href={job.checkSourceUrl} target="_blank" rel="noopener noreferrer">
                {t.checkSource}
              </a>
            </>
          ) : null}
        </p>
      ) : note === "ownWords" ? (
        <p className="mj-adnote">{t.ownWords}</p>
      ) : null}

      <div lang={textLang} className="mj-adbody">
        {prose.about.length > 0 ? (
          <section className="mj-intro">
            <Paragraphs items={prose.about} />
          </section>
        ) : null}
        {words.gives.length > 0 || prose.gives.length > 0 ? (
          <section>
            <h2 lang={pageLang} className="mj-cap">{t.employerOffers}</h2>
            <Paragraphs items={prose.gives} />
            {words.gives.length > 0 ? (
              <ul className="mj-chips">
                {words.gives.map((g) => (
                  <li key={g}>
                    <Icon name="check" />
                    {g}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
        {words.requirements.length > 0 || prose.requirements.length > 0 ? (
          <section>
            <h2 lang={pageLang} className="mj-h2">{t.employerAsks}</h2>
            <Paragraphs items={prose.requirements} />
            {words.requirements.length > 0 ? (
              <ul className="req">
                {words.requirements.map((r) => (
                  <li key={r}>
                    <Icon name="check" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
        {words.tasks.length > 0 || prose.tasks.length > 0 ? (
          <section>
            <h2 lang={pageLang} className="mj-h2">{t.theWork}</h2>
            <Paragraphs items={prose.tasks} />
            {words.tasks.length > 0 ? (
              <ul className="mj-list">
                {words.tasks.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}

function Paragraphs({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <>
      {items.map((p, i) => (
        <p key={`${i}-${p.slice(0, 24)}`} className="mj-para">
          {p}
        </p>
      ))}
    </>
  );
}
