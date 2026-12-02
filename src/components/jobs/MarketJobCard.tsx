import Link from "next/link";

import { Icon } from "@/components/site/Icon";
import { MARKET_LANG_TAG, MARKET_TEXTS, capitalised, type MarketLang } from "@/lib/market-jobs/i18n";
import { marketCardView } from "@/lib/market-jobs/pure";
import type { MarketSiteCard } from "@/lib/market-jobs/types";

/**
 * A job from the Norwegian market, in the same card frame as our own jobs
 * (ORDER 514, board 1 of the approved mockup). No photograph: a header with
 * the trade and its Norwegian name, so the card never reads as if ArbeidMatch
 * were the employer. The employer is "local employer" and nothing more.
 *
 * ORDER 688: the card is one subgrid of the row (site.css, .mjgrid), so every
 * card of a row has the same lines at the same height: header; Job ID; the
 * title and the employer's own title; the place; the apply-by line; at most two
 * benefits; then, pinned to the bottom, the pay line and the badges. Every line
 * is drawn even when empty, so a shorter card keeps its space in the middle.
 * The header names the trade, so no line under it says the trade again.
 */
export function MarketJobCard({ card, privateTest = false, lang = "en" }: { card: MarketSiteCard; privateTest?: boolean; lang?: MarketLang }) {
  const t = MARKET_TEXTS[lang];
  const v = marketCardView(card, privateTest, lang);
  // The title says more than the trade only when RecOS titled the job otherwise.
  const ownTitle = v.title.trim().toLowerCase() === v.tradeEn.trim().toLowerCase() ? null : v.title;
  return (
    <Link className="jc mjc" href={v.href}>
      <span className="mjc-h">
        {v.privateTest ? <span className="mj-test">{t.privateTest}</span> : null}
        <Icon name="wrench" />
        <h3 className="mjc-t">{capitalised(v.tradeEn)}</h3>
        {v.tradeNo ? (
          <span className="mjc-no">
            {t.norwegianLabel} <span lang="nb">{v.tradeNo}</span>
          </span>
        ) : null}
      </span>
      <span className="jc-b">
        <span className="mjc-top">
          <span className="mjc-id">{v.idLine}</span>
        </span>
        <span className="mjc-titles">
          {ownTitle ? <span className="mjc-ti">{ownTitle}</span> : null}
          {v.advertTitle ? <span className="mjc-adv">{v.advertTitle}</span> : null}
        </span>
        <span className="mjc-place">{v.placeLine}</span>
        <span className="jc-m mjc-apply">{v.applyByLine ?? ""}</span>
        <span className="mjc-perks">
          {v.perks.length > 0 ? (
            <span className="mjc-pl" role="list" lang={MARKET_LANG_TAG[v.perksLang]}>
              {v.perks.map((p) => (
                <span key={p} role="listitem">
                  <Icon name="check" />
                  <span>{p}</span>
                </span>
              ))}
            </span>
          ) : null}
          {v.morePerks ? <span className="mjc-more">{v.morePerks}</span> : null}
        </span>
        <span className="mjc-gap" aria-hidden="true" />
        <span className="jc-f">
          <span>{v.pay ?? ""}</span>
          <Icon name="arrow" />
        </span>
        <span className="mj-badges">
          {v.badges.map((b) => (
            <span key={b.label} className={`mj-badge ${b.tone}`}>
              {b.label}
            </span>
          ))}
          {v.courseHint ? <span className="mjc-hint">{v.courseHint}</span> : null}
        </span>
      </span>
    </Link>
  );
}
