"use client";

import { useEffect, useRef, useState } from "react";

import { candidateSignedIn } from "@/lib/candidateSession";
import { answerQuestion, type ChatAnswer, type JobFacts } from "@/lib/help-chat/answer";
import { answerLabel, rateCheck, visitorLabel, type ChatViewer } from "@/lib/help-chat/labels";
import { CHAT_TEXTS } from "@/lib/help-chat/texts";
import { usePopupLayer } from "./popup-layer";

/**
 * ORDER 1287: the Help chat panel of the job page, as in the approved mockup of 23 December 2026
 * (docs/mockups/job-detail-2026-12-23): suggestions, the visitor's questions with "Client" or the first name and
 * the time, the answers with "Help chat" and the time, the sources line, the language rule and Contact us for
 * one's own application.
 *
 * DO 8: the conversation lives in this tab only (sessionStorage) and the question is answered here, in the
 * browser; the server hears only an anonymous outcome for the daily count. No profile or application data is
 * read: whether the visitor is signed in is the one yes or no RecOS already gives this site.
 */

type Turn = { q: string; askedAt: number; a: ChatAnswer; answeredAt: number };

const SUGGESTIONS = ["How do I apply?", "What is the salary?", "Which languages do I need?", "Is housing included?", "Who employs me?"];
const RATE_KEY = "am-help-chat:times";
/** The moment a question is asked or answered (called from the send handler, never while drawing). */
const clock = () => Date.now();
const turnsKey = (refId: string) => `am-help-chat:${refId}`;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* the conversation is then kept only while the panel is open */
  }
}

function count(a: ChatAnswer, kind: JobFacts["kind"]) {
  try {
    void fetch("/api/help-chat/count", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outcome: a.outcome, kind, lang: a.lang }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* a count never surfaces */
  }
}

const X = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export function JdHelpChat({ facts, refId, close }: { facts: JobFacts; refId: string; close: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  usePopupLayer("ask", true, close, ref);
  // Drawn only in the browser (loaded with ssr: false), so the tab's conversation is read at once.
  const [turns, setTurns] = useState<Turn[]>(() => readJson<Turn[]>(turnsKey(refId), []));
  const [text, setText] = useState("");
  const [viewer, setViewer] = useState<ChatViewer>({ signedIn: false, firstName: null });

  useEffect(() => {
    let live = true;
    // RecOS says only yes or no; the first name is not sent to this site (FOUND in ORDER 1287).
    candidateSignedIn()
      .then((yes) => {
        if (live) setViewer({ signedIn: yes, firstName: null });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [refId]);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns]);

  const ask = (raw: string) => {
    const q = raw.trim().slice(0, 500);
    if (!q) return;
    const now = clock();
    const rate = rateCheck(readJson<number[]>(RATE_KEY, []), now);
    let a: ChatAnswer;
    if (!rate.allowed) {
      const t = CHAT_TEXTS.en;
      a = { outcome: "off_topic", lang: "en", note: null, text: t.rateLimited, links: [], langRule: null, contact: false };
    } else {
      writeJson(RATE_KEY, [...rate.kept, now]);
      a = answerQuestion(q, facts);
      count(a, facts.kind);
    }
    const next = [...turns, { q, askedAt: now, a, answeredAt: clock() }];
    setTurns(next);
    writeJson(turnsKey(refId), next);
    setText("");
  };

  const preset = (about: string) => `about=${about}${refId ? `;job=${refId}` : ""}`;

  return (
    <>
      <div className="jd-backdrop" onClick={close} aria-hidden="true" />
      <aside ref={ref} className="jd-askp" role="dialog" aria-modal="true" aria-labelledby="jd-ask-h">
        <div className="ah">
          <div>
            <b id="jd-ask-h">
              Help chat <em className="botb">Automatic</em>
            </b>
            <span>Write in any language. Answers only from what is on arbeidmatch.no.</span>
          </div>
          <button className="jd-mx" type="button" onClick={close} aria-label="Close">
            {X}
          </button>
        </div>
        <div className="ab" ref={bodyRef} aria-live="polite">
          <div className="sug">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => ask(s)}>
                {s}
              </button>
            ))}
          </div>
          {turns.map((t, i) => (
            <div key={`${t.askedAt}-${i}`} className="turn">
              <div className="who">{visitorLabel(viewer, new Date(t.askedAt))}</div>
              <div className="q">{t.q}</div>
              <div className="bwho">{answerLabel(viewer, new Date(t.answeredAt))}</div>
              <div className="a" lang={t.a.lang === "no" ? "nb" : t.a.lang}>
                {t.a.note ? <span className="anote2">{t.a.note}</span> : null}
                {t.a.text}
                {t.a.links.length > 0 ? (
                  <span className="alinks">
                    {t.a.links.map((l) => (
                      <a key={l.href + l.label} href={l.href} onClick={l.href.startsWith("#") ? close : undefined}>
                        {l.label}
                      </a>
                    ))}
                  </span>
                ) : null}
                {t.a.langRule ? <span className="arule">{t.a.langRule}</span> : null}
                {t.a.contact ? (
                  <button type="button" className="jd-lnk askct" data-sheet="message" data-sheet-set={preset("A job I saw")} onClick={close}>
                    {CHAT_TEXTS[t.a.lang].contact}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          <p className="srcs">Answers come from: this advert, Questions and answers, Life in Norway guides, salary pages and For candidates.</p>
          <p className="lang-rule">Applications need English, Norwegian, Danish or Swedish, unless the advert asks for another language.</p>
          <p className="anote">
            For your own application, use{" "}
            <button type="button" className="jd-lnk" data-sheet="message" data-sheet-set={preset("My application")} onClick={close}>
              Contact us
            </button>
            .
          </p>
        </div>
        <form
          className="af"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input type="text" placeholder="Ask in any language" aria-label="Your question" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} data-autofocus />
          <button className="jd-btn gold" type="submit" aria-label="Send">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />
            </svg>
          </button>
        </form>
      </aside>
    </>
  );
}
