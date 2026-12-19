import { useState } from "react";

import { LIST_TEXTS, MARKET_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { isTouchDevice, shareNatively, useTouchDevice } from "./native-share";
import { shareTexts } from "./share-text";

/**
 * The one way a job is shared on this site, for our own jobs, public adverts
 * and Glimt alike. His words, 19 December 2026: "la share sa aiba si textul
 * care pleaca o data cu linkul ... si chiar si primul comentariu", then "trebuie
 * o singura sursa de adevar nu mai multe". Every Share button opens this panel
 * (or the phone's own sheet through `shareFromPhone`), so a change here reaches
 * every place at once. The words come from `shareTexts`.
 */
export type ShareJob = { title: string; url: string; place?: string | null; pay?: string | null; lang: MarketLang };

function toClipboard(value: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard) return Promise.resolve(false);
  return navigator.clipboard.writeText(value).then(
    () => true,
    () => false,
  );
}

/**
 * On a phone: the phone's own share sheet with the text and the link; the post
 * text is also put on the clipboard, since Facebook's app drops it and takes it
 * with Paste. "unavailable" tells the caller to open the panel instead.
 */
export async function shareFromPhone(job: ShareJob): Promise<"shared" | "dismissed" | "unavailable"> {
  const { post } = shareTexts(job, job.lang);
  if (isTouchDevice()) void toClipboard(post);
  return shareNatively({ title: job.title, url: job.url, text: post });
}

/**
 * The panel inside a Share window: the ready text, the places, then the first comment for Facebook.
 * `afterPhone`: the phone's own sheet has just sent it (his yes, 19 December 2026): only the first
 * comment is offered, one tap away, since the phone has no window of ours.
 */
export function SharePanel({ job, onShare, afterPhone = false }: { job: ShareJob; onShare: () => void; afterPhone?: boolean }) {
  const l = LIST_TEXTS[job.lang];
  const m = MARKET_TEXTS[job.lang];
  const touch = useTouchDevice();
  const [copied, setCopied] = useState<"" | "text" | "post" | "comment">("");
  const texts = shareTexts(job, job.lang);
  const copy = (value: string, which: "text" | "post" | "comment") => {
    void toClipboard(value).then((ok) => setCopied(ok ? which : ""));
  };
  const url = encodeURIComponent(job.url);
  if (afterPhone) {
    return (
      <div className="mj-share">
        <p style={{ margin: 0, fontSize: 14 }}>{l.phoneComment}</p>
        <button type="button" className="btn gold" onClick={() => copy(texts.comment, "comment")}>
          {copied === "comment" ? l.commentCopied : l.copyComment}
        </button>
        <span className="sr-only" role="status">
          {copied === "comment" ? l.commentCopied : ""}
        </span>
      </div>
    );
  }
  return (
    <>
      <p className="mj-share-text" style={{ whiteSpace: "pre-line", padding: "10px 12px", borderRadius: 8, background: "rgba(127,127,127,.1)", fontSize: 14, lineHeight: 1.45 }}>
        {texts.full}
      </p>
      <div className="mj-share">
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            copy(texts.full, "text");
            onShare();
          }}
        >
          {copied === "text" ? l.textCopied : l.copyText}
        </button>
        <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(texts.full)}`} target="_blank" rel="noopener noreferrer" onClick={onShare}>
          WhatsApp
        </a>
        {/* The Messenger link opens the app, and only a phone has it. */}
        {touch ? (
          <a
            className="btn ghost"
            href={`fb-messenger://share/?link=${url}`}
            onClick={() => {
              copy(texts.post, "post");
              onShare();
            }}
          >
            Messenger
          </a>
        ) : null}
        <a
          className="btn ghost"
          href={`https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${encodeURIComponent(texts.post)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            // Facebook fills nothing in by itself: the text waits on the clipboard for Paste.
            copy(texts.post, "post");
            onShare();
          }}
        >
          Facebook
        </a>
        <a className="btn ghost" href={`mailto:?subject=${encodeURIComponent(job.title)}&body=${encodeURIComponent(texts.full)}`} onClick={onShare}>
          {m.email}
        </a>
      </div>
      {copied === "post" || copied === "comment" ? (
        <div className="mj-share">
          <p style={{ margin: 0, fontSize: 14 }}>{l.fbHint}</p>
          <button type="button" className="btn ghost" onClick={() => copy(texts.comment, "comment")}>
            {copied === "comment" ? l.commentCopied : l.copyComment}
          </button>
        </div>
      ) : null}
      <span className="sr-only" role="status">
        {copied === "text" ? l.textCopied : copied === "comment" ? l.commentCopied : copied === "post" ? l.fbHint : ""}
      </span>
    </>
  );
}
