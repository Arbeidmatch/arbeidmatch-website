"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/site/Icon";
import { LIST_TEXTS, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { Dialog } from "./MarketJobClient";
import { shareNatively, useTouchDevice } from "./native-share";
import { shareTexts } from "./share-text";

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
  place,
  pay,
  lang = "en",
  className = "btn ghost jc-share",
  onCounted,
  trigger,
}: {
  id: string;
  title: string;
  /** The job's page on this site, /stilling/<slug>. */
  path: string;
  /** The town and a stated pay, for the text that goes with the link. */
  place?: string | null;
  pay?: string | null;
  lang?: MarketLang;
  className?: string;
  onCounted?: () => void;
  /** ORDER 820: the Glimt rail draws its own round button; the dialog and the counting stay these. */
  trigger?: ReactNode;
}) {
  const t = LIST_TEXTS[lang];
  const m = MARKET_TEXTS[lang];
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"" | "text" | "post" | "comment">("");
  const sent = useRef(false);
  const touch = useTouchDevice();
  const url = `${SITE}${path}`;
  // His words, 19 December 2026: the share leaves with its text, and the first comment is ready too.
  const texts = shareTexts({ title, url, place, pay }, lang);
  const copy = (value: string, which: "text" | "post" | "comment") => {
    void navigator.clipboard
      ?.writeText(value)
      .then(() => setCopied(which))
      .catch(() => setCopied(""));
  };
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
          // The text is also put on the clipboard: an app that drops it (Facebook) can take it with Paste.
          if (touch) copy(texts.post, "post");
          const result = await shareNatively({ title, url, text: texts.post });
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
          {/* Drawn only while the window is open: a list of cards carries no hidden copies of it. */}
          {open ? (
            <p className="mj-share-text" style={{ whiteSpace: "pre-line", padding: "10px 12px", borderRadius: 8, background: "rgba(127,127,127,.1)", fontSize: 14, lineHeight: 1.45 }}>
              {texts.full}
            </p>
          ) : null}
          <div className="mj-share">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                copy(texts.full, "text");
                shared();
              }}
            >
              {copied === "text" ? t.textCopied : t.copyText}
            </button>
            <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(texts.full)}`} target="_blank" rel="noopener noreferrer" onClick={shared}>
              WhatsApp
            </a>
            {/* The Messenger link opens the app, and only a phone has it. */}
            {touch ? (
              <a
                className="btn ghost"
                href={`fb-messenger://share/?link=${encodeURIComponent(url)}`}
                onClick={() => {
                  copy(texts.post, "post");
                  shared();
                }}
              >
                Messenger
              </a>
            ) : null}
            <a
              className="btn ghost"
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(texts.post)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                // Facebook fills nothing in by itself: the text waits on the clipboard for Paste.
                copy(texts.post, "post");
                shared();
              }}
            >
              Facebook
            </a>
          </div>
          {copied === "post" || copied === "comment" ? (
            <div className="mj-share">
              <p style={{ margin: 0, fontSize: 14 }}>{t.fbHint}</p>
              <button type="button" className="btn ghost" onClick={() => copy(texts.comment, "comment")}>
                {copied === "comment" ? t.commentCopied : t.copyComment}
              </button>
            </div>
          ) : null}
          <span className="sr-only" role="status">
            {copied === "text" ? t.textCopied : copied === "comment" ? t.commentCopied : copied === "post" ? t.fbHint : ""}
          </span>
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

const LIKED_KEY = (id: string) => `am-job-liked:${id}`;
const SAVE_PATH = "M6 3h12v18l-6-4.5L6 21z";

/**
 * The job's photo with its round buttons on the right, as on Glimt: views,
 * Like, Share and Save. His words, 16 December 2026: "save inima si ce mai
 * trebuie unde sunt de aici din partea dreapta ca la glimt? ca le vad sub
 * numele jobului dar nu le pot accesa". The page itself is the view: one is
 * counted when it opens (once per visitor per job per day, by the route), and
 * the numbers are then read fresh, so a like or a share made here shows at
 * once. Like is the call Glimt makes; Save asks him to sign in, as Glimt does.
 * Without a photo the buttons stand alone in the same place.
 */
export function JobPageEngagement({
  id,
  title,
  path,
  initial,
  photo,
  loginHref,
  registerHref,
  lang = "en",
  apart = false,
  place,
  pay,
}: {
  id: string;
  title: string;
  path: string;
  /** The town and a stated pay, for the text a share carries. */
  place?: string | null;
  pay?: string | null;
  initial: Counts;
  /** The advert's photograph, or null when it has none to show. */
  photo: string | null;
  /** His words, 17 December 2026: the buttons stand beside the advert's details, not on the photo. */
  apart?: boolean;
  loginHref: string;
  registerHref: string;
  lang?: MarketLang;
}) {
  const [counts, setCounts] = useState<Counts>(initial);
  const [liked, setLiked] = useState(false);
  const [askSave, setAskSave] = useState(false);
  const viewed = useRef(false);
  useEffect(() => {
    try {
      setLiked(window.localStorage.getItem(LIKED_KEY(id)) === "1");
    } catch {
      // Private mode: the heart starts empty.
    }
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

  const remember = (on: boolean) => {
    try {
      if (on) window.localStorage.setItem(LIKED_KEY(id), "1");
      else window.localStorage.removeItem(LIKED_KEY(id));
    } catch {
      // Nothing to keep.
    }
  };
  const toggleLike = () => {
    const next = !liked;
    navigator.vibrate?.(12);
    setLiked(next);
    setCounts((c) => ({ ...c, likes: Math.max(0, c.likes + (next ? 1 : -1)) }));
    remember(next);
    void fetch(`/api/public/job-engagement/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: next ? "like" : "unlike" }),
      keepalive: true,
    })
      .then((r) => r.ok)
      .catch(() => false)
      .then((ok) => {
        if (ok) return;
        setLiked(!next);
        setCounts((c) => ({ ...c, likes: Math.max(0, c.likes + (next ? -1 : 1)) }));
        remember(!next);
      });
  };

  return (
    <div className={apart ? "jp-apart" : photo ? "jp-media" : "jp-media bare"}>
      {photo && !apart ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="ph" style={{ aspectRatio: "4 / 3", objectPosition: "50% 28%" }} src={photo} alt="" />
      ) : null}
      <div className="jp-rail" role="group" aria-label={LIST_TEXTS[lang].numbers(counts.views, counts.likes, counts.shares)}>
        <span className="jp-round" role="img" aria-label={`${counts.views} views`}>
          <Icon name="eye" />
          <small>{counts.views}</small>
        </span>
        <button type="button" className="jp-round" aria-label="Like" aria-pressed={liked} onClick={toggleLike}>
          <Icon name="heart" />
          <small>{counts.likes}</small>
        </button>
        <JobShareButton
          id={id}
          title={title}
          path={path}
          place={place}
          pay={pay}
          lang={lang}
          className="jp-round"
          onCounted={() => setCounts((c) => ({ ...c, shares: c.shares + 1 }))}
          trigger={
            <>
              <Icon name="share" />
              <small>{counts.shares}</small>
            </>
          }
        />
        <button type="button" className="jp-round" aria-label="Save" onClick={() => setAskSave(true)}>
          <svg className="i" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d={SAVE_PATH} />
          </svg>
          <small>Save</small>
        </button>
      </div>
      <Dialog open={askSave} onClose={() => setAskSave(false)} title="Sign in to save">
        <p>Sign in to save this job to your profile.</p>
        <div className="mj-share">
          <a className="btn ghost" href={registerHref}>
            Create a profile
          </a>
          <a className="btn gold" href={loginHref}>
            Sign in
          </a>
        </div>
        <div className="mj-dlg-a">
          <button type="button" className="btn ghost" onClick={() => setAskSave(false)}>
            Not now
          </button>
        </div>
      </Dialog>
    </div>
  );
}
