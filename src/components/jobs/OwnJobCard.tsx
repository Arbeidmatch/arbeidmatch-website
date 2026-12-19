import type { ReactNode } from "react";

import { Icon } from "@/components/site/Icon";
import type { OwnRow } from "@/lib/market-jobs/job-index";
import { LIST_TEXTS, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { ownPayLine } from "@/lib/market-jobs/pay-line";
import { staffPictureUrl } from "@/lib/market-jobs/pure";
import { CARD_PHOTO_SIZES, cardImageSrcSet } from "./card-image";
import { JobShareButton } from "./JobEngagement";
import { JobNumbers } from "./JobNumbers";

/**
 * The job card's frame, one for our own jobs and the market's (ORDER 709: "asa
 * le vreau si pe celelalte"), so the two cannot drift apart: the photo slot on
 * top with Share on it, the gold line, the title, the Norwegian word, where and
 * who employs, the facts, the counts, the Norwegian badge, and under a line the
 * pay or the apply-by text with the arrow. The whole card is one link; Share
 * and the staff link sit beside it, never inside it.
 */
export type JobCardFrameProps = {
  href: string | null;
  /** The photo and the point its crop keeps; null draws `icon` on the navy gradient. */
  photo: { url: string; position?: string } | null;
  icon: ReactNode;
  eyebrow: string;
  eyebrowLang?: string;
  title: string;
  titleLang?: string;
  tradeNo: string | null;
  place: string;
  meta: string;
  counts: { views: number | null | undefined; likes: number | null | undefined; shares: number | null | undefined } | null;
  norwegianRequired: boolean;
  footer: string;
  lang: MarketLang;
  share: { id: string; title: string; path: string; place?: string | null; pay?: string | null } | null;
  /** A link or a mark for staff over the photo's top left (Change picture, Private test). */
  corner?: ReactNode;
  /** ORDER 1067: the list's first card, whose photo is the largest thing painted: loaded at once, first. */
  first?: boolean;
};

export function JobCardFrame(p: JobCardFrameProps) {
  const m = MARKET_TEXTS[p.lang];
  const body = (
    <>
      {p.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="jc-ph"
          src={p.photo.url}
          // ORDER 1067: the width the box draws, from the ATS picture route; any other address as it is.
          srcSet={cardImageSrcSet(p.photo.url, 400)}
          sizes={cardImageSrcSet(p.photo.url) ? CARD_PHOTO_SIZES : undefined}
          alt=""
          loading={p.first ? "eager" : "lazy"}
          fetchPriority={p.first ? "high" : undefined}
          style={p.photo.position ? { objectPosition: p.photo.position } : undefined}
        />
      ) : (
        <div className="jc-ph" aria-hidden="true">
          {p.icon}
        </div>
      )}
      <span className="jc-b">
        <span className="eb" lang={p.eyebrowLang}>{p.eyebrow}</span>
        <h3 lang={p.titleLang}>{p.title}</h3>
        {p.tradeNo && p.tradeNo !== p.title ? (
          <span className="jc-no">
            {m.norwegianLabel} <span lang="nb">{p.tradeNo}</span>
          </span>
        ) : null}
        <p>{p.place}</p>
        <span className="jc-m">{p.meta}</span>
        {p.counts ? <JobNumbers views={p.counts.views} likes={p.counts.likes} shares={p.counts.shares} lang={p.lang} /> : null}
        {p.norwegianRequired ? (
          <span className="mj-badges">
            <span className="mj-badge navy">{m.norwegianRequired}</span>
            {/* ORDER 688: the one line under the badge, as on the market cards. */}
            <span className="mjc-hint">{m.courseHint}</span>
          </span>
        ) : null}
        <span className="jc-f">
          <span>{p.footer}</span>
          <Icon name="arrow" />
        </span>
      </span>
    </>
  );
  const card = p.href ? (
    <a className="jc" href={p.href}>
      {body}
    </a>
  ) : (
    <div className="jc">{body}</div>
  );
  // The Share button sits beside the card's link, never inside it (a button inside a link is two targets in one).
  return (
    <div className="jc-staff">
      {card}
      {p.share ? <JobShareButton id={p.share.id} title={p.share.title} path={p.share.path} place={p.share.place} pay={p.share.pay} lang={p.lang} /> : null}
      {p.corner ?? null}
    </div>
  );
}

/**
 * One job card of the approved mockup: the advert's own photo filling the
 * frame, the trade, the title, where and who employs, the pay, and the whole
 * card one link to the advert. A signed-in member of staff also gets "Change
 * picture (staff)" on the photo (rule 16), straight to the job's picture editor
 * in RecOS; it sits beside the card's link, never inside it.
 *
 * ORDER 711: drawn from an index row, so the server's first screen and the
 * browser's filtered list draw the same card from the same facts.
 */
export function OwnJobCard({ job, lang = "en", staffPicture = false, ats = "", first = false }: { job: OwnRow; lang?: MarketLang; staffPicture?: boolean; ats?: string; first?: boolean }) {
  const t = LIST_TEXTS[lang];
  // Our adverts are written in English: on a Norwegian or Romanian list their own words say so to a screen reader.
  const own = lang === "en" ? undefined : "en";
  const href = job.href;
  // ORDER 688: the fallback place in the list's language.
  const where = (job.location ?? "").trim() || (job.country ?? "").trim() || t.norway;
  // HIS WORDS, 4 October 2026: the card never names the client, so it says what the reader can know.
  const employs = job.engagement === "staffing" ? t.employedByUs : job.engagement === "recruitment" ? t.networkPartner : null;
  const dsb = job.public_requires_dsb || job.industry === "electrical";
  // ORDER 602: English first, with the Norwegian trade name beside it, as on the market cards.
  const title = (job.title_en ?? "").trim() || job.title;
  return (
    <JobCardFrame
      href={href}
      // The drawn card carries the job's own title in its pixels and a 16:10 crop cuts it: the trade icon stands in.
      photo={job.image_kind === "card" ? null : { url: job.image }}
      first={first}
      icon={<Icon name="wrench" />}
      eyebrow={job.category || t.openPosition}
      eyebrowLang={job.category ? own : undefined}
      title={title}
      titleLang={own}
      tradeNo={(job.trade_no ?? "").trim() || null}
      place={[where, employs].filter(Boolean).join(" · ")}
      meta={`${MARKET_TEXTS[lang].euEea}${dsb ? ` · ${t.dsbCertified}` : ""}`}
      counts={{ views: job.public_views, likes: job.public_likes, shares: job.public_shares }}
      norwegianRequired={job.public_requires_norwegian === true}
      footer={ownPayLine(job.rate, t)}
      lang={lang}
      share={href ? { id: job.id, title, path: href, place: where, pay: job.rate } : null}
      corner={
        staffPicture ? (
          <a className="mj-test jc-pic" href={staffPictureUrl(ats, job.id)} title={MARKET_TEXTS[lang].staffOnly}>
            <Icon name="edit" />
            {MARKET_TEXTS[lang].changePicture}
          </a>
        ) : null
      }
    />
  );
}
