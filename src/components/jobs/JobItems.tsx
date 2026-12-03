import type { ReactNode } from "react";

import { Icon } from "@/components/site/Icon";
import { LIST_TEXTS, MARKET_TEXTS, type ListView, type MarketLang } from "@/lib/market-jobs/i18n";
import type { IndexEntry } from "@/lib/market-jobs/job-index";
import { marketItem, ownItem, photoPosition, type JobItem } from "@/lib/market-jobs/list-item";
import { staffPictureUrl } from "@/lib/market-jobs/pure";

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

function Slot({ item }: { item: JobItem }) {
  if (item.photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="jv-slot jv-ph" src={item.photo.url} alt="" loading="lazy" style={{ objectPosition: photoPosition(item.photo) }} />;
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

function ListRow({ item, lang }: { item: JobItem; lang: MarketLang }) {
  return (
    <Wrap item={item} className="jv-row">
      <Slot item={item} />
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

function Card({ item, lang }: { item: JobItem; lang: MarketLang }) {
  const facts = [item.language, item.positions].filter((v): v is string => Boolean(v));
  if (item.photo) {
    return (
      <Wrap item={item} className="jv-card jv-wp">
        <span className="jv-pc" style={{ backgroundImage: `url("${item.photo.url.replace(/"/g, "%22")}")`, backgroundPosition: photoPosition(item.photo) }}>
          {item.privateTest ? <span className="mj-test jv-test">{MARKET_TEXTS[lang].privateTest}</span> : null}
          <span className="jv-pct">
            <b className="jv-t" lang={item.tradeLang}>{item.trade}</b>
            {item.place ? <span>{item.place}</span> : null}
          </span>
          <ItemCounts item={item} lang={lang} />
        </span>
        <span className="jv-meta">
          {item.pay ? <span className="jv-pay">{item.pay}</span> : null}
          {item.ownTitle ? <span>{item.ownTitle}</span> : null}
          {facts.map((f) => (
            <span key={f}>{f}</span>
          ))}
          {item.housing ? <span className="jv-plus">{item.housing}</span> : null}
        </span>
        {item.applyBy ? (
          <span className="jv-ft">
            <span>{item.applyBy}</span>
          </span>
        ) : null}
      </Wrap>
    );
  }
  return (
    <Wrap item={item} className="jv-card">
      <span className="jv-hd">
        <Slot item={item} />
        <Title item={item} lang={lang} />
      </span>
      <span className="jv-meta">
        {item.pay ? <span className="jv-pay">{item.pay}</span> : null}
        {item.place ? <span>{item.place}</span> : null}
        {facts.map((f) => (
          <span key={f}>{f}</span>
        ))}
        {item.housing ? <span className="jv-plus">{item.housing}</span> : null}
      </span>
      {item.applyBy || item.counts ? (
        <span className="jv-ft">
          <span>{item.applyBy ?? ""}</span>
          <ItemCounts item={item} lang={lang} />
        </span>
      ) : null}
    </Wrap>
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
  const one = (item: JobItem) => {
    const body = view === "list" ? <ListRow item={item} lang={lang} /> : view === "cards" ? <Card item={item} lang={lang} /> : <CompactRow item={item} lang={lang} />;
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
