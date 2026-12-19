import type { ReactNode } from "react";

import { Icon } from "@/components/site/Icon";
import { capitalised, isBuildingTrade, LIST_TEXTS, MARKET_TEXTS, marketDomain, type ListView, type MarketLang } from "@/lib/market-jobs/i18n";
import type { IndexEntry } from "@/lib/market-jobs/job-index";
import { marketItem, ownItem, photoPosition, type JobItem } from "@/lib/market-jobs/list-item";
import { staffPictureUrl } from "@/lib/market-jobs/pure";
import type { MarketSiteCard } from "@/lib/market-jobs/types";
import { cardImageSrcSet, ROW_PHOTO_SIZES } from "./card-image";
import { JobCardFrame, OwnJobCard } from "./OwnJobCard";

/**
 * ORDER 693: the public job list in the view the visitor chose, from the mockup
 * he approved on 2 December 2026: List (one white panel, a thin line between
 * jobs), Cards (two a row beside the filters, content height, no empty space)
 * and Compact (one thin text row a job). Every item is one link to the advert;
 * nothing inside it is another link or a button.
 */

/** Views, hearts and shares with the eye, the heart and the share sign of three linked dots. */
export function ItemCounts({ item, lang }: { item: JobItem; lang: MarketLang }) {
  const c = item.counts;
  if (!c) return null;
  return (
    <span className="jn" role="img" aria-label={LIST_TEXTS[lang].numbers(c.views, c.hearts, c.shares)}>
      <span>
        <Icon name="eye" />
        {c.views}
      </span>
      <span>
        <Icon name="heart" />
        {c.hearts}
      </span>
      <span>
        <Icon name="share" />
        {c.shares}
      </span>
    </span>
  );
}

function Slot({ item, first = false }: { item: JobItem; first?: boolean }) {
  if (item.photo) {
    const srcSet = cardImageSrcSet(item.photo.url);
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className="jv-slot jv-ph"
        src={item.photo.url}
        // ORDER 1067: an 88 px slot downloads a 104 px picture, not the 900 px original.
        srcSet={srcSet}
        sizes={srcSet ? ROW_PHOTO_SIZES : undefined}
        alt=""
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : undefined}
        style={{ objectPosition: photoPosition(item.photo) }}
      />
    );
  }
  return (
    <span className="jv-slot" aria-hidden="true">
      <Icon name="wrench" />
    </span>
  );
}

function Title({ item, lang }: { item: JobItem; lang: MarketLang }) {
  return (
    <span className="jv-tl">
      <b className="jv-t" lang={item.tradeLang}>{item.trade}</b>
      {item.ownTitle ? <span className="jv-adv">{item.ownTitle}</span> : null}
      {item.privateTest ? <span className="mj-test jv-test">{MARKET_TEXTS[lang].privateTest}</span> : null}
    </span>
  );
}

/** The whole item is one link (or, without a page, a plain block). */
function Wrap({ item, className, children }: { item: JobItem; className: string; children: ReactNode }) {
  return item.href ? (
    <a className={`${className} jv-a`} href={item.href}>
      {children}
    </a>
  ) : (
    <div className={className}>{children}</div>
  );
}

function ListRow({ item, lang, first = false }: { item: JobItem; lang: MarketLang; first?: boolean }) {
  return (
    <Wrap item={item} className="jv-row">
      <Slot item={item} first={first} />
      <span className="jv-mn">
        <Title item={item} lang={lang} />
        {item.pay ? <span className="jv-pay">{item.pay}</span> : null}
        {/* Each fact in its own column, so they stand under each other from job to job; an empty one stays empty. */}
        <span className="jv-cols">
          <span className="jv-c1">{item.place ?? ""}</span>
          <span className="jv-c2">{item.language ?? ""}</span>
          <span className="jv-c3">{item.positions ?? ""}</span>
        </span>
        {item.housing ? <span className="jv-plus">{item.housing}</span> : null}
      </span>
      <span className="jv-en">
        {item.applyBy ? <span className="jv-ap">{item.applyBy}</span> : null}
        <ItemCounts item={item} lang={lang} />
      </span>
    </Wrap>
  );
}

/** The hammer of the approved mockup, for a building trade's empty photo slot (the site's icon set has none). */
function Hammer() {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 12l-8.5 8.5a2.1 2.1 0 0 1-3-3L12 9" />
      <path d="M17.6 15L22 10.6" />
      <path d="M20.9 11.7l-1.3-1.3a2 2 0 0 1-.5-1.9l.3-1.2-2-2a6 6 0 0 0-4.2-1.8H10l1 1a6 6 0 0 1 1.8 4.2v1.3l2 2 1.3-.2a2 2 0 0 1 1.9.5l1.3 1.3" />
    </svg>
  );
}

/**
 * ORDER 709: a market job in Cards, drawn by our own card's frame (the mockup he
 * approved on 2 December 2026): the trade's photo or its icon on the navy
 * gradient, the domain, "Trade - Place", the Norwegian word, the place and the
 * employer line the advert gives, EU/EEA and the positions, the counts, the
 * Norwegian badge, and the pay when stated, else the apply-by text.
 */
const OUR_MARKED_PHOTO = /\/client-deck\//i;

export function MarketCard({ card, item, lang, first = false }: { card: MarketSiteCard; item: JobItem; lang: MarketLang; first?: boolean }) {
  const m = MARKET_TEXTS[lang];
  const town = (card.place ?? "").trim();
  const title = town ? `${item.trade} - ${town}` : item.trade;
  const tradeNo = capitalised(card.trade.no.trim()) || null;
  // Our own photos with our logo (the client deck) are for our jobs only: on another firm's advert they would say the person works for us.
  const photo = item.photo && !OUR_MARKED_PHOTO.test(item.photo.url) ? item.photo : null;
  return (
    <JobCardFrame
      href={item.href}
      photo={photo ? { url: photo.url, position: photoPosition(photo) } : null}
      first={first}
      icon={isBuildingTrade(card.trade.key) ? <Hammer /> : <Icon name="wrench" />}
      eyebrow={marketDomain(card.trade.key, lang) ?? LIST_TEXTS[lang].openPosition}
      title={title}
      tradeNo={lang === "no" ? null : tradeNo}
      place={[item.place, capitalised(m.localEmployer)].filter(Boolean).join(" · ")}
      meta={[m.euEea, item.positions].filter(Boolean).join(" · ")}
      counts={item.counts ? { views: item.counts.views, likes: item.counts.hearts, shares: item.counts.shares } : null}
      norwegianRequired={card.norwegianRequired === true}
      footer={item.pay ?? item.applyBy ?? ""}
      lang={lang}
      share={item.href ? { id: card.id, title, path: item.href, place: town || item.place, pay: item.pay } : null}
      corner={item.privateTest ? <span className="mj-test jc-pic">{m.privateTest}</span> : null}
    />
  );
}

function CompactRow({ item, lang }: { item: JobItem; lang: MarketLang }) {
  return (
    <Wrap item={item} className="jv-q">
      <b className="jv-t" lang={item.tradeLang}>{item.trade}</b>
      <span className="jv-q2">{item.place ?? ""}</span>
      <span className="jv-q3">{item.language ?? ""}</span>
      <span className="jv-q4">{item.applyShort ?? ""}</span>
      <ItemCounts item={item} lang={lang} />
    </Wrap>
  );
}

/** A staff member's Change picture on one of our jobs (rule 16): beside the item's link, never inside it. */
function StaffPicture({ item, lang, ats }: { item: JobItem; lang: MarketLang; ats: string }) {
  if (!item.ownId) return null;
  return (
    <a className="mj-test jc-pic jv-pic" href={staffPictureUrl(ats, item.ownId)} title={MARKET_TEXTS[lang].staffOnly}>
      <Icon name="edit" />
      {MARKET_TEXTS[lang].changePicture}
    </a>
  );
}

export function itemsOf(entries: readonly IndexEntry[], lang: MarketLang, opts: { privateTest?: boolean; testPhoto?: boolean } = {}): JobItem[] {
  return entries.map((e) => (e.kind === "own" ? ownItem(e.job, lang) : marketItem(e.card, lang, opts)));
}

export function JobItems({
  entries,
  view,
  lang,
  privateTest = false,
  testPhoto = false,
  staffPictures = false,
  ats = "",
}: {
  entries: readonly IndexEntry[];
  view: ListView;
  lang: MarketLang;
  privateTest?: boolean;
  testPhoto?: boolean;
  staffPictures?: boolean;
  ats?: string;
}) {
  const items = itemsOf(entries, lang, { privateTest, testPhoto });
  if (view === "cards") {
    // ORDER 709: Cards draws our own card for both, so ours and the market's stand in one grid as one kind of card.
    return (
      <div className="jv jv-cards" data-view={view}>
        {entries.map((e, i) => (
          <div key={items[i].key} className="jv-it">
            {/* ORDER 1067: the first card's photo is the largest thing painted, so it loads at once; the rest stay lazy. */}
            {e.kind === "own" ? <OwnJobCard job={e.job} lang={lang} staffPicture={staffPictures} ats={ats} first={i === 0} /> : <MarketCard card={e.card} item={items[i]} lang={lang} first={i === 0} />}
          </div>
        ))}
      </div>
    );
  }
  const one = (item: JobItem, i: number) => {
    const body = view === "list" ? <ListRow item={item} lang={lang} first={i === 0} /> : <CompactRow item={item} lang={lang} />;
    return staffPictures && item.ownId ? (
      <div key={item.key} className="jv-staff">
        {body}
        <StaffPicture item={item} lang={lang} ats={ats} />
      </div>
    ) : (
      <div key={item.key} className="jv-it">
        {body}
      </div>
    );
  };
  return (
    <div className={`jv jv-${view}`} data-view={view}>
      {items.map(one)}
    </div>
  );
}
