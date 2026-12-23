import Link from "next/link";

import { jobCardImage, jobUrl, rateLine, type PublicJob } from "@/lib/jobs-fetch";
import { roleWithoutCity } from "@/lib/job-title";
import { photoOf } from "@/lib/market-jobs/list-item";
import { marketJobPath } from "@/lib/market-jobs/pure";
import type { MarketSiteCard } from "@/lib/market-jobs/types";
import { tradeFromTitle } from "@/lib/trades";

/**
 * ORDER 1285, DO 14: More jobs under the advert. Same trade only, the job itself left out, in this order: the
 * Sponsored box (paid featured firm adverts, at most 3), our staffing jobs, our recruitment jobs, market adverts.
 * A row is the title, the employer on one line, and the place with the pay on the right; no icons, and our jobs
 * carry no "ArbeidMatch job" tag. Nothing in the feeds marks an advert as featured yet, so the Sponsored box is
 * drawn only for rows that say so.
 */

export type MoreRow = { key: string; href: string; title: string; employer: string; place: string; pay: string | null; photo: string | null; sponsored?: boolean };

export function ownTrade(job: Pick<PublicJob, "title" | "title_en" | "trade_no">): string | null {
  return tradeFromTitle(job.title_en) ?? tradeFromTitle(job.title) ?? tradeFromTitle(job.trade_no);
}

/** The site's trade name (lib/trades) of a market trade, which RecOS sends in lower case ("electrician"). */
export function marketTrade(t: { key: string; en: string; no: string } | null | undefined): string | null {
  if (!t) return null;
  return tradeFromTitle(t.en) ?? tradeFromTitle(t.no) ?? tradeFromTitle(t.key);
}

export function moreJobRows({
  trade,
  exceptSlug,
  marketTradeKey,
  exceptMarketId,
  own,
  market,
}: {
  trade: string | null;
  /** The market trade key of the page's own job, when it is a market advert. */
  marketTradeKey?: string | null;
  exceptSlug?: string | null;
  exceptMarketId?: string | null;
  own: PublicJob[];
  market: MarketSiteCard[];
}): MoreRow[] {
  if (!trade && !marketTradeKey) return [];
  const ours = trade ? own.filter((j) => j.public_slug && j.public_slug !== exceptSlug && ownTrade(j) === trade) : [];
  const ownRow = (j: PublicJob): MoreRow => ({
    key: `o-${j.id}`,
    href: jobUrl(j) ?? "/jobs",
    title: roleWithoutCity((j.title_en ?? "").trim() || j.title, j.location),
    employer: j.engagement === "recruitment" ? "Employed by our network partner" : "Employed by ArbeidMatch",
    place: (j.location ?? "").trim(),
    pay: rateLine(j),
    photo: jobCardImage(j),
  });
  const staffing = ours.filter((j) => j.engagement !== "recruitment").map(ownRow);
  const recruitment = ours.filter((j) => j.engagement === "recruitment").map(ownRow);
  const adverts = market
    .filter((c) => c.state === "open" && c.id !== exceptMarketId && ((marketTradeKey && c.trade?.key === marketTradeKey) || (trade && marketTrade(c.trade) === trade)))
    .slice(0, 6)
    .map<MoreRow>((c) => ({
      key: `m-${c.id}`,
      href: marketJobPath(c.id),
      title: c.title,
      employer: "Local employer",
      place: (c.place ?? "").trim(),
      pay: c.pay ?? "Salary agreed",
      photo: photoOf(c.photo)?.url ?? null,
    }));
  return [...staffing, ...recruitment, ...adverts].slice(0, 12);
}

function Row({ r }: { r: MoreRow }) {
  return (
    <Link className="jd-row" href={r.href}>
      <div className="ph">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {r.photo ? <img src={r.photo} alt="" loading="lazy" decoding="async" /> : null}
      </div>
      <div>
        <h3>{r.title}</h3>
        <p className="emp">
          <span>{r.employer}</span>
        </p>
        <p className="plc">
          <span>{r.place}</span>
          {r.pay ? <b>{r.pay}</b> : null}
        </p>
      </div>
    </Link>
  );
}

export function JdMoreJobs({ heading, rows, chips }: { heading: string; rows: MoreRow[]; chips: Array<{ href: string; label: string }> }) {
  if (rows.length === 0 && chips.length === 0) return null;
  const sponsored = rows.filter((r) => r.sponsored).slice(0, 3);
  const rest = rows.filter((r) => !r.sponsored);
  return (
    <section className="jd-wrap jd-rel" aria-labelledby="jd-more-h">
      <h2 id="jd-more-h">{heading}</h2>
      {sponsored.length > 0 ? (
        <section className="jd-spons" aria-label="Sponsored">
          <div className="sph">Sponsored</div>
          {sponsored.map((r) => (
            <Row key={r.key} r={r} />
          ))}
        </section>
      ) : null}
      {rest.map((r) => (
        <Row key={r.key} r={r} />
      ))}
      {chips.length > 0 ? (
        <div className="jd-chips">
          {chips.map((c) => (
            <Link key={c.href + c.label} href={c.href}>
              {c.label}
            </Link>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** DO 15: the Contact us block at the top of the navy footer. */
export function JdHelpbar({ preset }: { preset: string }) {
  return (
    <section className="jd-helpbar">
      <div className="jd-wrap">
        <div>
          <b>Questions about a job or your application?</b>
          <span>Write to us and pick what it is about.</span>
        </div>
        <button className="jd-btn ghost" type="button" data-sheet="message" data-sheet-set={preset}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>Contact us</span>
        </button>
      </div>
    </section>
  );
}

/** The Norwegian flag beside the place (the only country our feeds hold today). */
export function NorwayFlag() {
  return (
    <svg className="jd-flag" viewBox="0 0 22 16" role="img" aria-label="Norway">
      <rect width="22" height="16" fill="#BA0C2F" />
      <path d="M6 0h4v16H6zM0 6h22v4H0z" fill="#fff" />
      <path d="M7 0h2v16H7zM0 7h22v2H0z" fill="#00205B" />
    </svg>
  );
}
