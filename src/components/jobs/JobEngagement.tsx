"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/site/Icon";
import { LIST_TEXTS, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { Dialog } from "./MarketJobClient";
import { JobNumbers } from "./JobNumbers";
import { shareNatively, useTouchDevice } from "./native-share";

/** The address a shared job carries: the public site, the same on the server and in the browser. */
const SITE = "https://www.arbeidmatch.no";

type Counts = { views: number; likes: number; shares: number };

/**
 * A view or a share of one of our jobs (ORDER 602). This site's own route
 * counts it once per visitor per job per day and asks the ATS; true when it
 * was counted now, false for a repeat, staff, a bot or a failure.
 */
function postEngagement(id: string, action: "view" | "share"): Promise<boolean> {
  return fetch(`/api/public/job-engagement/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
    // A share that leaves the page (WhatsApp, Facebook) still arrives.
    keepalive: true,
  })
    .then(async (res) => res.ok && ((await res.json().catch(() => ({}))) as { counted?: unknown }).counted === true)
    .catch(() => false);
}

/**
 * The Share button and its window, as the market jobs share (ORDER 514): copy
 * the link, WhatsApp, Messenger, Facebook. Pressing any of them is one share,
 * counted once per visitor per job per day by the route.
 */
export function JobShareButton({
  id,
  title,
  path,
  lang = "en",
  className = "btn ghost jc-share",
  onCounted,
  trigger,
}: {
  id: string;
  title: string;
  /** The job's page on this site, /stilling/<slug>. */
  path: string;
  lang?: MarketLang;
  className?: string;
  onCounted?: () => void;
  /** ORDER 820: the Glimt rail draws its own round button; the dialog and the counting stay these. */
  trigger?: ReactNode;
}) {
  const t = LIST_TEXTS[lang];
  const m = MARKET_TEXTS[lang];
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const sent = useRef(false);
  const touch = useTouchDevice();
  const url = `${SITE}${path}`;
  const text = `${title}: ${url}`;
  const shared = () => {
    if (sent.current) return;
    sent.current = true;
    void postEngagement(id, "share").then((counted) => {
      if (counted) onCounted?.();
    });
  };
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={async () => {
          // On a phone: the phone's own share sheet. Our window only where there is none.
          const result = await shareNatively({ title, url });
          if (result === "shared") shared();
          if (result === "unavailable") setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-label={trigger ? t.share : undefined}
      >
        {trigger ?? (
          <>
            <Icon name="share" />
            {t.share}
          </>
        )}
      </button>
      {/* His report, 8 December 2026: in Glimt the window came up as bare text, the four places run together.
          The window's styles hang on the site's own wrapper, and Glimt is drawn outside it. */}
      <span className={trigger ? "ams" : undefined} style={{ display: "contents" }}>
        <Dialog open={open} onClose={() => setOpen(false)} title={t.shareTitle}>
          <p>{t.shareLead}</p>
          <div className="mj-share">
            <button
              type="button"
              className="btn ghost"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
                shared();
              }}
            >
              {copied ? m.linkCopied : m.copyLink}
            </button>
            <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={shared}>
              WhatsApp
            </a>
            {/* The Messenger link opens the app, and only a phone has it. */}
            {touch ? (
              <a className="btn ghost" href={`fb-messenger://share/?link=${encodeURIComponent(url)}`} onClick={shared}>
                Messenger
              </a>
            ) : null}
            <a
              className="btn ghost"
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={shared}
            >
              Facebook
            </a>
            <span className="sr-only" role="status">
              {copied ? m.linkCopied : ""}
            </span>
          </div>
          <div className="mj-dlg-a">
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
              {m.close}
            </button>
          </div>
        </Dialog>
      </span>
    </>
  );
}

/**
 * The numbers and the Share button at the top of a job page. The page itself
 * is the view: one is counted when it opens (once per visitor per job per day,
 * by the route), and the numbers are then read fresh, so a share made here
 * shows at once.
 */
export function JobPageEngagement({
  id,
  title,
  path,
  initial,
  lang = "en",
}: {
  id: string;
  title: string;
  path: string;
  initial: Counts;
  lang?: MarketLang;
}) {
  const [counts, setCounts] = useState<Counts>(initial);
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    const fresh = () =>
      fetch(`/api/public/job-engagement/${encodeURIComponent(id)}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { data?: Partial<Counts> } | null) => {
          const d = body?.data;
          if (d && typeof d.views === "number") setCounts({ views: d.views, likes: Number(d.likes) || 0, shares: Number(d.shares) || 0 });
        })
        .catch(() => undefined);
    void postEngagement(id, "view").then(fresh);
  }, [id]);
  return (
    <div className="jn-row">
      <JobNumbers views={counts.views} likes={counts.likes} shares={counts.shares} lang={lang} />
      <JobShareButton
        id={id}
        title={title}
        path={path}
        lang={lang}
        className="btn ghost jn-share"
        onCounted={() => setCounts((c) => ({ ...c, shares: c.shares + 1 }))}
      />
    </div>
  );
}
