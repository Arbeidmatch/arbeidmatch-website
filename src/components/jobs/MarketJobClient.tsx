"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/site/Icon";
import { LIST_TEXTS, MARKET_TEXTS, fitQuestionText, fitWindowLang, floorSourceText, marketLangHref, type MarketLang } from "@/lib/market-jobs/i18n";
import { marketCardView, marketJobPath, marketSignInPath, PASS_REASONS, PAY_WEEKS, payMonth, REPORT_REASONS, spacedNumber, type MarketEventInput, type PayAnswer, type PayWeek } from "@/lib/market-jobs/pure";
import { isTouchDevice, shareNatively, useTouchDevice } from "./native-share";
import { shareTexts } from "./share-text";
import type { FitAnswer, FitQuestion, StartingPay } from "@/lib/market-jobs/types";

/**
 * The entry gate, loaded when the window opens (ORDER 713). Imported directly,
 * its stylesheet went with the share button on every job card, so /jobs and the
 * trade and town pages waited on it before the first paint.
 */
const CreateProfile = dynamic(() => import("@/components/candidate-login/CandidateLoginScreen").then((m) => m.CreateProfile), {
  ssr: false,
  loading: () => null,
});

/** The address a shared job carries: the public site, the same on the server and in the browser. */
const SITE = "https://www.arbeidmatch.no";

/** The address a shared market job carries, in the reader's language. */
export function marketShareUrl(id: string, lang: MarketLang): string {
  return `${SITE}${marketLangHref(marketJobPath(id), lang)}`;
}

/**
 * The parts of a market job page that a visitor presses (ORDER 514, boards 3
 * and 4). Every press goes to this site's own route, which adds the anonymous
 * visitor id and the secret and posts it on to RecOS; nothing here talks to
 * RecOS directly.
 */

function postEvent(id: string, event: MarketEventInput): Promise<boolean> {
  return fetch(`/api/market-jobs/${encodeURIComponent(id)}/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
    // A press that leaves the page (Recommend me, the direct apply button) still arrives.
    keepalive: true,
  })
    .then((res) => res.ok)
    .catch(() => false);
}

/**
 * ORDER 694: the two short questions under the pay, side by side, minimum first.
 * Pressing one opens its answer under them and closes the other; both are closed
 * when the page loads. A question whose figure RecOS does not send is not drawn.
 */
export function PayQuestions({ minimum, typical, lang = "en" }: { minimum: PayAnswer | null; typical: PayAnswer | null; lang?: MarketLang }) {
  const t = MARKET_TEXTS[lang];
  const [open, setOpen] = useState<"min" | "typ" | null>(null);
  const baseId = useId();
  const asks = [
    minimum ? { key: "min" as const, label: t.askMinimum, answer: minimum } : null,
    typical ? { key: "typ" as const, label: t.askTypical, answer: typical } : null,
  ].filter((a): a is { key: "min" | "typ"; label: string; answer: PayAnswer } => a !== null);
  if (!asks.length) return null;
  return (
    <>
      <div className="mj-asks">
        {asks.map((a) => (
          <button
            key={a.key}
            type="button"
            className="mj-ask"
            aria-expanded={open === a.key}
            aria-controls={`${baseId}-${a.key}`}
            onClick={() => setOpen(open === a.key ? null : a.key)}
          >
            {a.label}
          </button>
        ))}
      </div>
      {asks.map((a) => (
        <div key={a.key} id={`${baseId}-${a.key}`} className="mj-ans" hidden={open !== a.key}>
          <b>{a.answer.figure}</b>
          <span>{a.answer.sentence}</span>
          <small>
            {t.source}{" "}
            <a href={a.answer.source.url} target="_blank" rel="noopener noreferrer">
              {a.answer.source.text}
            </a>
          </small>
        </div>
      ))}
    </>
  );
}

const PHONE = "(max-width: 760px)";

/**
 * ORDER 694: on a phone the blocks inside are groups that open one at a time
 * (`defaultOpen` open first, or none); on a tablet and a computer every group
 * is open and its summary hidden, so the blocks read as headed sections. The
 * server draws them all open.
 */
export function PhoneGroups({ className, defaultOpen = null, lang, children }: { className: string; defaultOpen?: string | null; lang?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const groups = () => Array.from(box.querySelectorAll<HTMLDetailsElement>(":scope > details.mj-grp"));
    const mq = window.matchMedia(PHONE);
    const apply = () => {
      const all = groups();
      if (!mq.matches) {
        for (const d of all) d.open = true;
        return;
      }
      const first = all.find((d) => d.dataset.key === defaultOpen) ?? null;
      for (const d of all) d.open = d === first;
    };
    const onToggle = (e: Event) => {
      const d = e.target;
      // Only the groups themselves; a dialog or popover inside them is left alone.
      if (!(d instanceof HTMLDetailsElement) || d.parentElement !== box || !d.classList.contains("mj-grp")) return;
      if (!d.open) {
        // Wider than a phone, a group never closes.
        if (!mq.matches) d.open = true;
        return;
      }
      if (mq.matches) for (const other of groups()) if (other !== d && other.open) other.open = false;
    };
    apply();
    box.dataset.ready = "";
    box.addEventListener("toggle", onToggle, true);
    mq.addEventListener("change", apply);
    return () => {
      box.removeEventListener("toggle", onToggle, true);
      mq.removeEventListener("change", apply);
    };
  }, [defaultOpen]);
  return (
    <div ref={ref} className={className} lang={lang}>
      {children}
    </div>
  );
}

/** One view per page load. */
export function MarketViewBeacon({ id }: { id: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void postEvent(id, { kind: "view" });
  }, [id]);
  return null;
}

/**
 * A modal dialog on the native element: Escape closes it, focus moves in when
 * it opens and back to the button that opened it when it closes.
 */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const opener = useRef<Element | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  // ORDER 1023: the dialog is a step of its own, so the browser's Back closes it and leaves the job where it is.
  useEffect(() => {
    if (!open) return;
    let ours = true;
    window.history.pushState(window.history.state, "");
    const onPop = () => {
      ours = false;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (ours) window.history.back();
    };
  }, [open]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      opener.current = document.activeElement;
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="mj-dlg"
      aria-labelledby={titleId}
      onClose={() => {
        onClose();
        if (opener.current instanceof HTMLElement) opener.current.focus();
      }}
      onClick={(e) => {
        // A press on the backdrop (the dialog element itself, outside its panel) closes it.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mj-dlg-p">
        <h2 id={titleId} className="mj-dlg-t">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

const WORKING_TIME_URL = "https://www.arbeidstilsynet.no/arbeidstid-og-organisering/arbeidstid/";

function rateText(rate: number): string {
  return Number.isInteger(rate) ? String(rate) : rate.toFixed(2);
}

/**
 * Check my pay (board 3): the month the legal minimum gives for the week the
 * visitor picks. Shown only when RecOS sends the trade's rate; the rate is the
 * one the owner keeps in Settings, and nothing else is estimated.
 */
export function CheckMyPayButton({
  id,
  title,
  place,
  minimum,
  fit = [],
  className = "btn navy",
  lang = "en",
}: {
  id: string;
  title: string;
  place: string | null;
  minimum: StartingPay;
  fit?: FitQuestion[];
  className?: string;
  lang?: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const [open, setOpen] = useState(false);
  const [week, setWeek] = useState<PayWeek>(37.5);
  const rate = Number(minimum.rate);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const pay = payMonth(rate, week);
  const note = week === "rotation" ? t.rotationNote : pay.overtime > 0 ? t.overtimeNote(pay.overtime) : t.hoursNote(pay.hours);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {t.checkMyPay}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.payTitle}>
        <p className="mj-pay-lead">
          {[title, place].filter(Boolean).join(", ")}. {t.chooseHours}
        </p>
        <div className="mj-weeks" role="group" aria-label={t.hoursAWeek}>
          {PAY_WEEKS.map((option) => (
            <button
              key={option.label}
              type="button"
              className={`btn ${week === option.key ? "navy" : "ghost"}`}
              aria-pressed={week === option.key}
              onClick={() => setWeek(option.key)}
            >
              {t.weekLabel(option.key)}
            </button>
          ))}
        </div>
        <div className="mj-paybox" aria-live="polite">
          <div>
            <div className="mj-paycap">{t.legalMinimumForYou}</div>
            <b className="mj-paynum">{t.perHour(rateText(rate))}</b>
          </div>
          <div>
            <div className="mj-paycap">{t.perMonth}</div>
            <b className="mj-paynum">{t.aboutNok(spacedNumber(pay.month))}</b>
          </div>
          <p className="mj-paywide">
            <b>{t.workingTimeLabel}</b> {t.workingTime} {t.source}{" "}
            <a href={WORKING_TIME_URL} target="_blank" rel="noopener noreferrer">
              {t.workingTimeLink}
            </a>
            .
          </p>
          <p className="mj-paywide mj-paynote">
            {note} {t.holidayPay} {floorSourceText(minimum.source.text, lang)}. {t.employerAgrees}
          </p>
        </div>
        <div className="mj-dlg-a mj-pay-a">
          <a className="mj-paylink" href={minimum.source.url} target="_blank" rel="noopener noreferrer">
            {t.seeRates}
          </a>
          <RecommendButton id={id} fit={fit} lang={lang} />
          <button type="button" className="btn navy" onClick={() => setOpen(false)}>
            {t.close}
          </button>
        </div>
      </Dialog>
    </>
  );
}

/**
 * ORDER 619, the source's terms: the apply function deep-links straight to
 * where the employer takes applications, with no window in between. The URL is
 * the employer's application page, or the advert itself when it gives none; the
 * press is still counted as check_source.
 */
export function ApplyDirectButton({ id, url, lang = "en" }: { id: string; url: string; lang?: MarketLang }) {
  const t = MARKET_TEXTS[lang];
  return (
    <a className="btn ghost" href={url} target="_blank" rel="noopener noreferrer" lang="nb" onClick={() => void postEvent(id, { kind: "check_source" })}>
      {t.applyDirect}
    </a>
  );
}

/**
 * Register in the same window (ORDER 514, rule 14b; board 7): the one entry
 * gate, drawn inside the job's window, with the job as its source. The letter
 * confirms the e-mail, the onboarding follows, and RecOS saves the request for
 * this job with the profile (rule 20), so nobody leaves the page to register.
 */
function RegisterHere({ id, lang, check = null }: { id: string; lang: MarketLang; check?: string | null }) {
  return (
    <>
      <p className="mj-reg-lead">{MARKET_TEXTS[lang].registerLead}</p>
      {/* The one entry gate speaks English and Norwegian; a Romanian page opens it in English. */}
      <CreateProfile lang={lang === "no" ? "no" : "en"} params={new URLSearchParams({ job: id, ...(check ? { check } : {}) })} onSignIn={() => window.location.assign(marketSignInPath(id))} embedded />
    </>
  );
}

type FitState = "idle" | "busy" | "failed" | FitAnswer;

/**
 * Check if I fit (ORDER 514, rules 13, 14 and 20; board 3): a yes or no for each
 * requirement of the job. RecOS answers the button: all met, Recommend me (the
 * visitor registers with the job named); missing only what can be added on the
 * spot, register and add it; anything else, Jobs that fit me and no
 * recommendation for this job.
 */
function FitDialog({ id, questions, open, onClose, lang: pageLang, glimtCheck = null }: { id: string; questions: FitQuestion[]; open: boolean; onClose: () => void; lang: MarketLang; glimtCheck?: string | null }) {
  // His rule, 11 December 2026: the window speaks the language of its questions, never Yes and No over Norwegian.
  const lang = fitWindowLang(questions, pageLang);
  const t = MARKET_TEXTS[lang];
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [state, setState] = useState<FitState>("idle");
  const [registering, setRegistering] = useState(false);
  const left = questions.filter((q) => answers[q.id] === undefined).length;

  async function check(next: Record<string, boolean>) {
    if (questions.some((q) => next[q.id] === undefined)) {
      setState("idle");
      return;
    }
    setState("busy");
    try {
      const res = await fetch(`/api/market-jobs/${encodeURIComponent(id)}/fit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState((await res.json()) as FitAnswer);
    } catch {
      setState("failed");
    }
  }

  function answer(qid: string, yes: boolean) {
    const next = { ...answers, [qid]: yes };
    setAnswers(next);
    void check(next);
  }

  const verdict = typeof state === "object" ? state.verdict : null;
  const total = questions.length;
  const result =
    state === "failed"
      ? t.fitFailed
      : state === "busy"
        ? t.checking
        : left > 0
          ? t.answerLeft(left)
          : verdict?.state === "fits"
            ? t.fitsAll(total)
            : verdict?.state === "add"
              ? t.fitsAdd(verdict.met, total)
              : verdict
                ? t.fitsOther(verdict.met, total)
                : "";

  if (registering) {
    return (
      <Dialog open={open} onClose={onClose} title={t.registerFree}>
        <RegisterHere id={id} lang={lang} check={glimtCheck} />
        <div className="mj-dlg-a">
          <button type="button" className="btn ghost" onClick={() => setRegistering(false)}>
            {t.back}
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onClose={onClose} title={t.checkIfIFit}>
      <ol className="mj-fit">
        {questions.map((q) => (
          <li key={q.id}>
            <p>{fitQuestionText(q.text, lang)}</p>
            <div className="mj-fit-a" role="group" aria-label={fitQuestionText(q.text, lang)}>
              <button type="button" className={`btn ${answers[q.id] === true ? "navy" : "ghost"}`} aria-pressed={answers[q.id] === true} onClick={() => answer(q.id, true)}>
                {t.yes}
              </button>
              <button type="button" className={`btn ${answers[q.id] === false ? "navy" : "ghost"}`} aria-pressed={answers[q.id] === false} onClick={() => answer(q.id, false)}>
                {t.no}
              </button>
            </div>
          </li>
        ))}
      </ol>
      <p className={`mj-fit-r${verdict?.state === "fits" ? " ok" : ""}`} role="status" aria-live="polite">
        {result}
      </p>
      {verdict?.state === "jobs_that_fit" && typeof state === "object" && state.jobsThatFit.length ? (
        <ul className="mj-fit-jobs">
          {state.jobsThatFit.map((j) => (
            <li key={j.id}>
              {/* ORDER 688: the job named in the page's language, as its card names it. */}
              <a href={marketLangHref(marketJobPath(j.id), lang)}>
                {marketCardView(j, false, lang).title}
                {j.place ? `, ${j.place}` : ""}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mj-dlg-a">
        <button type="button" className="btn ghost" onClick={onClose}>
          {t.close}
        </button>
        {verdict?.state === "fits" ? (
          <button
            type="button"
            className="btn gold"
            onClick={() => {
              void postEvent(id, { kind: "recommend" });
              setRegistering(true);
            }}
          >
            {t.recommendMe}
          </button>
        ) : verdict?.state === "add" ? (
          <button type="button" className="btn gold" onClick={() => setRegistering(true)}>
            {t.registerFree}
          </button>
        ) : verdict?.state === "jobs_that_fit" ? (
          <a className="btn navy" href={marketLangHref("/jobs", lang)}>
            {t.jobsThatFitMe}
          </a>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Recommend me opens Check if I fit first (rule 13); a job without stated requirements opens the registration in the same window. */
export function RecommendButton({
  id,
  fit = [],
  className = "btn gold",
  label,
  lang = "en",
  check = null,
}: {
  id: string;
  fit?: FitQuestion[];
  className?: string;
  label?: string;
  lang?: MarketLang;
  /** ORDER 860: the five answers of the Glimt check (encodeCheck), carried to the registration when given. */
  check?: string | null;
}) {
  const t = MARKET_TEXTS[lang];
  const text = label ?? t.recommendMe;
  const [open, setOpen] = useState(false);
  if (!fit.length) {
    return (
      <>
        <button
          type="button"
          className={className}
          onClick={() => {
            void postEvent(id, { kind: "recommend" });
            setOpen(true);
          }}
        >
          {text}
        </button>
        {open ? (
          <Dialog open={open} onClose={() => setOpen(false)} title={t.registerFree}>
            <RegisterHere id={id} lang={lang} check={check} />
          </Dialog>
        ) : null}
      </>
    );
  }
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {text}
      </button>
      {open ? <FitDialog id={id} questions={fit} open={open} onClose={() => setOpen(false)} lang={lang} glimtCheck={check} /> : null}
    </>
  );
}

function ReasonForm({
  reasons,
  name,
  noteLabel,
  noteRequiredFor,
  onCancel,
  onSend,
  lang,
}: {
  reasons: Array<{ key: string; label: string }>;
  name: string;
  noteLabel: (needed: boolean) => string;
  noteRequiredFor: string;
  onCancel: () => void;
  onSend: (reason: string, note: string) => Promise<void>;
  lang: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const noteId = useId();
  const needsNote = reason === noteRequiredFor;
  const valid = Boolean(reason) && (!needsNote || note.trim().length > 0);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid || busy) return;
        setBusy(true);
        await onSend(reason, note.trim());
        setBusy(false);
      }}
    >
      <fieldset className="mj-reasons">
        <legend className="sr-only">{t.reason}</legend>
        {reasons.map((r) => (
          <label key={r.key} className="mj-reason">
            <input type="radio" name={name} value={r.key} checked={reason === r.key} onChange={() => setReason(r.key)} required />
            <span>{r.label}</span>
          </label>
        ))}
      </fieldset>
      <label className="mj-note" htmlFor={noteId}>
        {noteLabel(needsNote)}
      </label>
      <textarea id={noteId} className="mj-ta" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} required={needsNote} />
      <div className="mj-dlg-a">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button type="submit" className="btn navy" disabled={!valid || busy} aria-disabled={!valid || busy}>
          {t.send}
        </button>
      </div>
    </form>
  );
}

/** Report this advert, at the foot of the page. */
export function ReportAdvert({ id, lang = "en" }: { id: string; lang?: MarketLang }) {
  const t = MARKET_TEXTS[lang];
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button type="button" className="mj-report" onClick={() => setOpen(true)}>
        <Icon name="flag" />
        {t.report}
      </button>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          setDone(false);
          setFailed(false);
        }}
        title={t.report}
      >
        {done ? (
          <>
            <p role="status">{t.reportThanks}</p>
            <div className="mj-dlg-a">
              <button type="button" className="btn navy" onClick={() => setOpen(false)}>
                {t.close}
              </button>
            </div>
          </>
        ) : (
          <>
            <p>{t.reportLead}</p>
            {failed ? (
              <p role="alert" className="mj-err">
                {t.reportFailed}
              </p>
            ) : null}
            <ReasonForm
              lang={lang}
              reasons={REPORT_REASONS.map((r) => ({ key: r.key, label: t.reportReasons[r.key] }))}
              name="report-reason"
              noteRequiredFor="other"
              noteLabel={t.noteWrong}
              onCancel={() => setOpen(false)}
              onSend={async (reason, note) => {
                const ok = await postEvent(id, { kind: "report", reason, ...(note ? { note } : {}) });
                setFailed(!ok);
                setDone(ok);
              }}
            />
          </>
        )}
      </Dialog>
    </>
  );
}

export function ShareLinks({
  id,
  title,
  onShare,
  lang,
  place,
  pay,
}: {
  id: string;
  title: string;
  onShare: () => void;
  lang: MarketLang;
  /** The town and a stated pay, for the text that goes with the link. */
  place?: string | null;
  pay?: string | null;
}) {
  const t = MARKET_TEXTS[lang];
  const l = LIST_TEXTS[lang];
  const [copied, setCopied] = useState<"" | "text" | "post" | "comment">("");
  const touch = useTouchDevice();
  const url = marketShareUrl(id, lang);
  // His words, 19 December 2026: the share leaves with its text, Facebook too, and the first comment is ready.
  const texts = shareTexts({ title, url, place, pay }, lang);
  const copy = (value: string, which: "text" | "post" | "comment") => {
    void navigator.clipboard
      ?.writeText(value)
      .then(() => setCopied(which))
      .catch(() => setCopied(""));
  };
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
            href={`fb-messenger://share/?link=${encodeURIComponent(url)}`}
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
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(texts.post)}`}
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
        <a className="btn ghost" href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(texts.full)}`} onClick={onShare}>
          {t.email}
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

/** A count RecOS sent, as a whole number; absent from an ATS that predates it. */
function count(n: number | null | undefined): number | null {
  return typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : null;
}

/** Keep's sign, a bookmark; the site's icon set has none. */
function KeepIcon() {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M18 20l-6-3.5L6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1z" />
    </svg>
  );
}

/**
 * ORDER 694: the four reactions follow the screen. On a computer a navy bar
 * floating at the bottom centre: Interested with the number of hearts, Keep,
 * Pass, Send with the number of shares, each with its word. On a tablet and a
 * phone four round buttons down the right edge, above the bottom bar, the
 * number under the heart and the share sign, the word under Keep and Pass (CSS
 * decides by width). Hide is gone; Pass keeps its reasons, Send its window.
 */
export function MarketReactions({
  id,
  title,
  hearts,
  shares,
  lang = "en",
}: {
  id: string;
  title: string;
  hearts?: number | null;
  shares?: number | null;
  lang?: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const [kept, setKept] = useState(false);
  const [interested, setInterested] = useState(false);
  const [passed, setPassed] = useState(false);
  const [sharedNow, setSharedNow] = useState(false);
  const [dialog, setDialog] = useState<"pass" | "send" | null>(null);
  const shared = useRef(false);
  const countSend = () => {
    if (shared.current) return;
    shared.current = true;
    setSharedNow(true);
    void postEvent(id, { kind: "send" });
  };
  const heartCount = count(hearts);
  const shareCount = count(shares);
  // The visitor's own press counts at once; RecOS counts it once a day.
  const heartsShown = heartCount === null ? null : heartCount + (interested ? 1 : 0);
  const sharesShown = shareCount === null ? null : shareCount + (sharedNow ? 1 : 0);
  return (
    <div className="mj-react" role="group" aria-label={t.actions}>
      <div className="mj-react-b">
        <button
          type="button"
          className="mj-ract"
          aria-pressed={interested}
          aria-label={heartsShown === null ? t.interested : `${t.interested}, ${t.heartsLabel(heartsShown)}`}
          onClick={() => {
            if (!interested) void postEvent(id, { kind: "interested" });
            setInterested(true);
          }}
        >
          <span className="mj-ri">
            <Icon name="heart" />
          </span>
          {heartsShown !== null ? <b className="mj-rn">{heartsShown}</b> : null}
          <span className={`mj-rw${heartsShown !== null ? " mj-rw-n" : ""}`}>{t.interested}</span>
        </button>
        <button
          type="button"
          className="mj-ract"
          aria-pressed={kept}
          onClick={() => {
            if (!kept) void postEvent(id, { kind: "keep" });
            setKept(true);
          }}
        >
          <span className="mj-ri">
            <KeepIcon />
          </span>
          <span className="mj-rw">{kept ? t.kept : t.keep}</span>
        </button>
        <button type="button" className="mj-ract" aria-pressed={passed} onClick={() => setDialog("pass")}>
          <span className="mj-ri">
            <Icon name="x" />
          </span>
          <span className="mj-rw">{passed ? t.passed : t.pass}</span>
        </button>
        <button
          type="button"
          className="mj-ract"
          aria-label={sharesShown === null ? t.send : `${t.send}, ${t.sharesLabel(sharesShown)}`}
          onClick={async () => {
            // On a phone: the phone's own share sheet. Our window only where there is none.
            const url = marketShareUrl(id, lang);
            const post = shareTexts({ title, url }, lang).post;
            if (isTouchDevice()) void navigator.clipboard?.writeText(post).catch(() => undefined);
            const result = await shareNatively({ title, url, text: post });
            if (result === "shared") countSend();
            if (result === "unavailable") setDialog("send");
          }}
        >
          <span className="mj-ri">
            <Icon name="share" />
          </span>
          {sharesShown !== null ? <b className="mj-rn">{sharesShown}</b> : null}
          <span className={`mj-rw${sharesShown !== null ? " mj-rw-n" : ""}`}>{t.send}</span>
        </button>
      </div>

      <Dialog open={dialog === "pass"} onClose={() => setDialog(null)} title={t.whyPass}>
        <p>{t.passLead}</p>
        <ReasonForm
          lang={lang}
          reasons={PASS_REASONS.map((r) => ({ key: r.key, label: t.passReasons[r.key] }))}
          name="pass-reason"
          noteRequiredFor="other"
          noteLabel={t.noteWhy}
          onCancel={() => setDialog(null)}
          onSend={async (reason, note) => {
            await postEvent(id, { kind: "pass", reason, ...(note ? { note } : {}) });
            setPassed(true);
            setDialog(null);
          }}
        />
      </Dialog>

      <Dialog open={dialog === "send"} onClose={() => setDialog(null)} title={t.sendTitle}>
        <p>{t.sendLead}</p>
        <ShareLinks
          lang={lang}
          id={id}
          title={title}
          onShare={countSend}
        />
        <div className="mj-dlg-a">
          <button type="button" className="btn ghost" onClick={() => setDialog(null)}>
            {t.close}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
