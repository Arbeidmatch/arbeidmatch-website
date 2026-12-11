import { PhoneGroups } from "@/components/jobs/MarketJobClient";
import { MARKET_LANG_TAG, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { advertFor, isEmptyAdvert } from "@/lib/market-jobs/pure";
import type { MarketSiteDetail } from "@/lib/market-jobs/types";

/**
 * The employer's advert on a market job page (ORDER 659): the work, what the
 * employer asks for and offers, in the language chosen once at the top of the
 * page. The English and Romanian pages show the stored translation, written
 * about the employer in the third person, with the translation note and the
 * link to the source beside it. The advert keeps no choice of its own.
 *
 * ORDER 660: the whole advert; under each heading the employer's paragraphs
 * come before the list items, as the advert wrote them.
 *
 * ORDER 688: no line ever says a translation is missing or on its way; the
 * translation note stands only over words translated from the language the
 * employer wrote in. The body's lang is the language of the words shown.
 *
 * ORDER 694: no label over the employer's own words. Sections in this order:
 * About the position (the introduction), The work, What the employer asks for,
 * What the employer offers (a plain list). On a phone the four are groups that
 * open one at a time, The work open and first.
 */
export function AdvertText({
  job,
  lang,
}: {
  job: Pick<MarketSiteDetail, "id" | "requirements" | "tasks" | "gives" | "prose" | "english" | "romanian" | "checkSourceUrl" | "advertLanguage">;
  lang: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const { words, wordsLang, note } = advertFor(job, lang);
  if (isEmptyAdvert(words)) return null;
  const textLang = MARKET_LANG_TAG[wordsLang];
  // Our own headings stay in the page's language inside the advert's body.
  const pageLang = MARKET_LANG_TAG[lang];
  const prose = words.prose ?? { about: [], tasks: [], requirements: [], gives: [] };
  const sections = [
    {
      key: "about",
      title: t.aboutPosition,
      body: prose.about.length ? <Paragraphs items={prose.about} /> : null,
    },
    {
      key: "work",
      title: t.theWork,
      body:
        words.tasks.length || prose.tasks.length ? (
          <>
            <Paragraphs items={prose.tasks} />
            {words.tasks.length ? (
              <ul className="mj-list">
                {words.tasks.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null,
    },
    {
      key: "asks",
      title: t.employerAsks,
      body:
        words.requirements.length || prose.requirements.length ? (
          <>
            <Paragraphs items={prose.requirements} />
            {words.requirements.length ? (
              <ul className="mj-list">
                {words.requirements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null,
    },
    {
      key: "offers",
      title: t.employerOffers,
      body:
        words.gives.length || prose.gives.length ? (
          <>
            <Paragraphs items={prose.gives} />
            {words.gives.length ? (
              <ul className="mj-list">
                {words.gives.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null,
    },
  ].filter((s) => s.body !== null);
  // On a phone The work opens first; without it, the first section shown.
  const first = sections.some((s) => s.key === "work") ? "work" : (sections[0]?.key ?? null);

  return (
    <div className="card mj-advert">
      <PhoneGroups className="mj-adbody" defaultOpen={first} lang={textLang}>
        {sections.map((s, i) => (
          <details key={s.key} className="mj-grp" data-key={s.key} open>
            <summary className="mj-grp-s" lang={pageLang}>
              {s.title}
            </summary>
            <section className="mj-grp-b">
              {i === 0 ? (
                <h2 lang={pageLang} className="mj-h2 mj-grp-h">
                  {s.title}
                </h2>
              ) : (
                <h3 lang={pageLang} className="mj-h3 mj-grp-h">
                  {s.title}
                </h3>
              )}
              {s.body}
            </section>
          </details>
        ))}
      </PhoneGroups>
      {/* His rule, 11 December 2026: a notice like this never at the top of a page, always at the bottom. */}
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
      ) : null}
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
