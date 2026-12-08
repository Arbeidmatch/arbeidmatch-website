import { MARKET_LANGS, MARKET_LANG_CODE, MARKET_LANG_NAME, MARKET_LANG_TAG, MARKET_TEXTS, marketLangHref, type MarketLang } from "@/lib/market-jobs/i18n";

/**
 * EN | NO | RO on a market job page (ORDER 514, rule 7), drawn as on the
 * boards: a round button with the globe and only the active code; opened, the
 * three languages as plain links. A details element and links, no script, so
 * it works before anything has loaded and every choice opens the page at the
 * top (rule 12).
 */
export function MarketLanguageSwitch({ path, current, explicit = false }: { path: string; current: MarketLang; explicit?: boolean }) {
  // A page whose own language is not English names English in the address too.
  const href = (lang: MarketLang) => (explicit && lang === "en" ? `${path}${path.includes("?") ? "&" : "?"}lang=en` : marketLangHref(path, lang));
  const t = MARKET_TEXTS[current];
  return (
    <details className="mj-lang">
      <summary aria-label={`${t.langSwitch}: ${MARKET_LANG_NAME[current]}`}>
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" />
        </svg>
        {MARKET_LANG_CODE[current]}
      </summary>
      <ul>
        {MARKET_LANGS.map((lang) => (
          <li key={lang}>
            <a href={href(lang)} hrefLang={MARKET_LANG_TAG[lang]} lang={MARKET_LANG_TAG[lang]} aria-current={lang === current ? "true" : undefined}>
              <b>{MARKET_LANG_CODE[lang]}</b> {MARKET_LANG_NAME[lang]}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
