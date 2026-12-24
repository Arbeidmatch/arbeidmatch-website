"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Icon } from "@/components/site/Icon";
import { RECOS_BASE } from "@/components/candidate-login/candidateLoginRules";
import { candidateSignedIn, forgetCandidateSession } from "@/lib/candidateSession";
import { latestOnly } from "@/lib/job-detail/requests";
import { holdPageScroll } from "@/lib/scroll-lock";
import { slugify } from "@/lib/market-jobs/filters";
import { MARKET_TEXTS, fitQuestionText, fitRequirementLine, fitWindowLang, floorSourceText, marketLangHref, tradeName, type MarketLang } from "@/lib/market-jobs/i18n";
import { marketJobPath, marketSignInPath, PASS_REASONS, PAY_WEEKS, payMonth, REPORT_REASONS, spacedNumber, type MarketEventInput, type PayAnswer, type PayWeek } from "@/lib/market-jobs/pure";
import { SharePanel, shareFromPhone } from "./share-panel";
import type { FitAnswer, FitQuestion, FitVerdict, StartingPay } from "@/lib/market-jobs/types";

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

const noSubscribe = () => () => {};
const pageBody = () => document.body;
const noBody = () => null;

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
  // ORDER 1308 (CP-4): drawn on the page's body, so a window opened from the job page's rail stays visible when the
  // rail steps aside for the footer; the site's wrapper class carries the window's styles there.
  const host = useSyncExternalStore(noSubscribe, pageBody, noBody);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      opener.current = document.activeElement;
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open, host]);
  // ORDER 1308 (CP-5): the page behind does not scroll while the window is open.
  useEffect(() => {
    if (!open) return;
    return holdPageScroll();
  }, [open]);
  if (!host) return null;
  return createPortal(
    <div className="ams" style={{ display: "contents" }}>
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
    </div>,
    host,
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
          <CheckIfIFitButton id={id} fit={fit} lang={lang} />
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

/** The trade of a job, as the page has it: its key and its words. */
export type FitTrade = { key: string; en: string; no: string };

/** ORDER 688: the topic the Norwegian course request carries, the same as NorwegianCourseBox's (COURSE_TOPIC). */
const COURSE_TOPIC = "Norwegian courses";

/**
 * ORDER 695 (his words, 2 December 2026: "sa fie pe rand nu toate amestecate", "yes si no sa fie in
 * dreapta intrebarii", "intrebarile numerotate"): one question under another, each numbered in a
 * round mark, the question, and Yes and No on the right of it on the same row; the chosen answer
 * stays filled navy. On a phone Yes and No stay on the right and the question wraps.
 */
export function FitRows({ questions, answers, lang, onAnswer }: { questions: readonly FitQuestion[]; answers: Readonly<Record<string, boolean>>; lang: MarketLang; onAnswer?: (id: string, yes: boolean) => void }) {
  const t = MARKET_TEXTS[lang];
  return (
    <ol className="mj-fit">
      {questions.map((q, i) => (
        <li key={q.id} className="mj-fit-q">
          <b className="mj-fit-n" aria-hidden="true">
            {i + 1}
          </b>
          <p className="mj-fit-t">{fitQuestionText(q.text, lang)}</p>
          <div className="mj-fit-a" role="group" aria-label={fitQuestionText(q.text, lang)}>
            <button type="button" className={`btn ${answers[q.id] === true ? "navy" : "ghost"}`} aria-pressed={answers[q.id] === true} onClick={() => onAnswer?.(q.id, true)}>
              {t.yes}
            </button>
            <button type="button" className={`btn ${answers[q.id] === false ? "navy" : "ghost"}`} aria-pressed={answers[q.id] === false} onClick={() => onAnswer?.(q.id, false)}>
              {t.no}
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Where "See <trade> jobs" goes: the job list filtered on the trade, in the page's language. */
export function tradeJobsHref(trade: FitTrade | null | undefined, lang: MarketLang): string {
  const slug = trade ? slugify(trade.en) : "";
  return marketLangHref(slug ? `/jobs?trade=${encodeURIComponent(slug)}` : "/jobs", lang);
}

/**
 * ORDER 695 step 5: the result, once every question is answered. A heading, the requirements written
 * to the person with a tick or a missing mark, and one button:
 *  - every requirement met: Recommend me;
 *  - at least half: Create profile, and beside a missing Norwegian the course request;
 *  - fewer than half: the other jobs of the trade; no profile and no recommendation for this job.
 */
export function FitResult({
  id,
  verdict,
  questions,
  answers,
  lang,
  trade = null,
  onRecommend,
  onCreateProfile,
  onLeave,
}: {
  id: string;
  verdict: FitVerdict;
  questions: readonly FitQuestion[];
  answers: Readonly<Record<string, boolean>>;
  lang: MarketLang;
  trade?: FitTrade | null;
  onRecommend?: () => void;
  onCreateProfile?: () => void;
  /** The course request opens over the page, so the window closes first. */
  onLeave?: () => void;
}) {
  const t = MARKET_TEXTS[lang];
  const state = verdict.state === "add" ? "most" : verdict.state;
  const word = trade ? tradeName(trade, lang).toLowerCase() : null;
  const title = state === "fits" ? t.fitMetAll : state === "most" ? t.fitMetMost : t.fitOtherJobs(word);
  return (
    <div className={`mj-fit-res ${state}`} role="status" aria-live="polite">
      <h3 className="mj-fit-h">{title}</h3>
      <ul className="mj-fit-list">
        {questions.map((q) => {
          const ok = answers[q.id] === true;
          return (
            <li key={q.id} className={ok ? "ok" : "miss"}>
              <span className="mj-fit-i" role="img" aria-label={ok ? t.met : t.missing}>
                <Icon name={ok ? "check" : "x"} />
              </span>
              <span>
                {fitRequirementLine(q.text, lang)}
                {!ok && state === "most" && q.addable === "language" ? (
                  <>
                    {". "}
                    <button type="button" className="mj-fit-fix" data-sheet="message" data-sheet-set={`about=${COURSE_TOPIC};job=${id}`} onClick={() => onLeave?.()}>
                      {t.askCourses}
                    </button>
                  </>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mj-dlg-a">
        {state === "fits" ? (
          <button type="button" className="btn gold" onClick={() => onRecommend?.()}>
            {t.recommendMe}
          </button>
        ) : state === "most" ? (
          <button type="button" className="btn gold" onClick={() => onCreateProfile?.()}>
            {t.createProfile}
          </button>
        ) : (
          <a className="btn ghost" href={tradeJobsHref(trade, lang)}>
            {t.seeTradeJobs(word)}
          </a>
        )}
      </div>
    </div>
  );
}

/**
 * Check if I fit (ORDER 514, rules 13, 14 and 20; ORDER 695): a yes or no for each
 * requirement of the job, numbered, then the result RecOS answers (FitResult).
 */
function FitDialog({
  id,
  questions,
  open,
  onClose,
  lang: pageLang,
  glimtCheck = null,
  trade = null,
}: {
  id: string;
  questions: FitQuestion[];
  open: boolean;
  onClose: () => void;
  lang: MarketLang;
  glimtCheck?: string | null;
  trade?: FitTrade | null;
}) {
  // His rule, 11 December 2026: the window speaks the language of its questions, never Yes and No over Norwegian.
  const lang = fitWindowLang(questions, pageLang);
  const t = MARKET_TEXTS[lang];
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [state, setState] = useState<FitState>("idle");
  const [registering, setRegistering] = useState(false);
  const left = questions.filter((q) => answers[q.id] === undefined).length;
  // ORDER 1308 (CP-7): every answer sends a check; only the reply to the newest one is shown.
  const [gate] = useState(latestOnly);

  async function check(next: Record<string, boolean>) {
    const tag = gate.next();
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
      const reply = (await res.json()) as FitAnswer;
      if (gate.isLatest(tag)) setState(reply);
    } catch {
      if (gate.isLatest(tag)) setState("failed");
    }
  }

  function answer(qid: string, yes: boolean) {
    const next = { ...answers, [qid]: yes };
    setAnswers(next);
    void check(next);
  }

  const verdict = typeof state === "object" && left === 0 && state.verdict.state !== "unanswered" ? state.verdict : null;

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
      <FitRows questions={questions} answers={answers} lang={lang} onAnswer={answer} />
      {verdict && state !== "busy" ? (
        <FitResult
          id={id}
          verdict={verdict}
          questions={questions}
          answers={answers}
          lang={lang}
          trade={trade}
          onRecommend={() => {
            void postEvent(id, { kind: "recommend" });
            setRegistering(true);
          }}
          onCreateProfile={() => setRegistering(true)}
          onLeave={onClose}
        />
      ) : (
        <>
          <p className={state === "failed" ? "mj-fit-left mj-err" : "mj-fit-left"} role={state === "failed" ? "alert" : "status"} aria-live="polite">
            {state === "failed" ? t.fitFailed : state === "busy" ? t.checking : t.answerLeft(left)}
          </p>
          <div className="mj-dlg-a">
            <button type="button" className="btn ghost" onClick={onClose}>
              {t.close}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}

/**
 * ORDER 695 steps 3 and 6: the page's one primary button. A job with questions opens them; a job
 * with nothing to check offers the profile plainly, and Recommend me follows the profile.
 */
export function CheckIfIFitButton({
  id,
  fit = [],
  className = "btn gold",
  lang = "en",
  trade = null,
}: {
  id: string;
  fit?: FitQuestion[];
  className?: string;
  lang?: MarketLang;
  trade?: FitTrade | null;
}) {
  const t = MARKET_TEXTS[lang];
  const [open, setOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  const close = () => {
    setOpen(false);
    setRegistering(false);
  };
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {t.checkIfIFit}
      </button>
      {open && fit.length ? <FitDialog id={id} questions={fit} open={open} onClose={close} lang={lang} trade={trade} /> : null}
      {open && !fit.length ? (
        <Dialog open={open} onClose={close} title={registering ? t.registerFree : t.fitNothingTitle}>
          {registering ? (
            <RegisterHere id={id} lang={lang} />
          ) : (
            <>
              <p>{t.fitNothingLead}</p>
              <div className="mj-dlg-a">
                <button type="button" className="btn gold" onClick={() => setRegistering(true)}>
                  {t.createProfile}
                </button>
              </div>
            </>
          )}
        </Dialog>
      ) : null}
    </>
  );
}

/**
 * Recommend me opens Check if I fit first (rule 13); a job without stated requirements opens the
 * registration in the same window. ORDER 695: no longer on the market job page at rest (that page
 * has CheckIfIFitButton); the Glimt feed still offers it on an advert.
 */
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

/** A count RecOS sent, as a whole number; absent from an ATS that predates it. */
function count(n: number | null | undefined): number | null {
  return typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : null;
}

type MarkKind = "keep" | "interested";
type Marks = { signedIn: boolean; kept?: boolean; interested?: boolean };

/** ORDER 695: RecOS's door for the candidate's own Keep and Interested; the candidate's session cookie goes with the call. */
const MARKS_URL = `${RECOS_BASE}/api/public/candidate-market-jobs`;
const MARKS_EVENT = "am-market-marks";

/**
 * ORDER 695 step 7: where Sign in and the registration end, inside the candidate portal, from where
 * RecOS sends the person back to this job with ?then=keep (or interested), and the page keeps or
 * marks the job without a second press.
 */
export function marketMarkReturnPath(id: string, then: MarkKind, lang: MarketLang): string {
  const q = new URLSearchParams({ job: id, then });
  if (lang !== "en") q.set("lang", lang);
  return `/candidate/market-job-return?${q.toString()}`;
}

export function marketMarkSignInHref(id: string, then: MarkKind, lang: MarketLang): string {
  return `/candidate-login?${new URLSearchParams({ next: marketMarkReturnPath(id, then, lang) }).toString()}`;
}

async function marksCall(id: string, write?: { kind: MarkKind; on: boolean }): Promise<Marks | null> {
  try {
    const res = await fetch(write ? MARKS_URL : `${MARKS_URL}?${new URLSearchParams({ job: id }).toString()}`, {
      method: write ? "POST" : "GET",
      credentials: "include",
      cache: "no-store",
      headers: write ? { "Content-Type": "application/json" } : undefined,
      body: write ? JSON.stringify({ job: id, ...write }) : undefined,
    });
    if (res.status === 401 || res.status === 403) return { signedIn: false };
    if (!res.ok) return null;
    return (await res.json()) as Marks;
  } catch {
    return null;
  }
}

/** The page draws the reactions twice (computer and phone); both show the same state. */
function shareMarks(id: string, marks: Marks) {
  window.dispatchEvent(new CustomEvent(MARKS_EVENT, { detail: { id, marks } }));
}

/** ?then=keep after signing in is carried out once, by whichever copy of the reactions reads it first. */
let thenTaken = false;
function takeThen(): MarkKind | null {
  if (thenTaken) return null;
  const url = new URL(window.location.href);
  const then = url.searchParams.get("then");
  if (then !== "keep" && then !== "interested") return null;
  thenTaken = true;
  url.searchParams.delete("then");
  window.history.replaceState(window.history.state, "", url.toString());
  return then;
}

/**
 * ORDER 695 step 7 (his words, 2 December 2026: "ca sa poata sa keep trebuie sa creeze cont, si ca
 * sa dea interested"): the window a visitor who is not signed in sees on Keep or Interested.
 */
function AccountWindow({ id, kind, lang, onClose }: { id: string; kind: MarkKind | null; lang: MarketLang; onClose: () => void }) {
  const t = MARKET_TEXTS[lang];
  const [creating, setCreating] = useState(false);
  const then = kind ?? "keep";
  const signIn = marketMarkSignInHref(id, then, lang);
  return (
    <Dialog
      open={kind !== null}
      onClose={() => {
        setCreating(false);
        onClose();
      }}
      title={creating ? t.registerFree : then === "interested" ? t.accountInterestedTitle : t.accountKeepTitle}
    >
      {creating ? (
        <CreateProfile lang={lang === "no" ? "no" : "en"} params={new URLSearchParams({ job: id, next: marketMarkReturnPath(id, then, lang) })} onSignIn={() => window.location.assign(signIn)} embedded />
      ) : (
        <>
          <p>{t.accountLead}</p>
          <div className="mj-dlg-a">
            <button type="button" className="btn gold" onClick={() => setCreating(true)}>
              {t.createProfile}
            </button>
            <a className="btn ghost" href={signIn}>
              {t.signIn}
            </a>
          </div>
        </>
      )}
    </Dialog>
  );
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
  place,
  pay,
  hearts,
  shares,
  lang = "en",
}: {
  id: string;
  title: string;
  /** The town and a stated pay, for the text a share carries. */
  place?: string | null;
  pay?: string | null;
  hearts?: number | null;
  shares?: number | null;
  lang?: MarketLang;
}) {
  const t = MARKET_TEXTS[lang];
  const [kept, setKept] = useState(false);
  const [interested, setInterested] = useState(false);
  // The heart the page's count already holds for this candidate, read when the page opens.
  const [wasInterested, setWasInterested] = useState(false);
  const [account, setAccount] = useState<MarkKind | null>(null);
  const [markFailed, setMarkFailed] = useState(false);
  const busy = useRef(false);
  const [passed, setPassed] = useState(false);
  const [sharedNow, setSharedNow] = useState(false);
  // His word, 19 December 2026: a job is saved only for a signed-in candidate, so nothing kept is lost
  // (ORDER 695: Keep and Interested open the account window, AccountWindow, and store on the profile).
  const [dialog, setDialog] = useState<"pass" | "send" | "comment" | null>(null);
  const shared = useRef(false);
  const countSend = () => {
    if (shared.current) return;
    shared.current = true;
    setSharedNow(true);
    void postEvent(id, { kind: "send" });
  };
  const heartCount = count(hearts);
  const shareCount = count(shares);

  useEffect(() => {
    const onMarks = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; marks: Marks }>).detail;
      if (d?.id !== id) return;
      setKept(Boolean(d.marks.kept));
      setInterested(Boolean(d.marks.interested));
    };
    window.addEventListener(MARKS_EVENT, onMarks);
    let gone = false;
    const then = takeThen();
    void candidateSignedIn().then(async (yes) => {
      if (!yes || gone) return;
      const now = await marksCall(id);
      if (!now?.signedIn || gone) return;
      setWasInterested(Boolean(now.interested));
      shareMarks(id, now);
      // Back from signing in: the job is kept or marked without a second press.
      if (then && !(then === "keep" ? now.kept : now.interested)) {
        const done = await marksCall(id, { kind: then, on: true });
        if (done?.signedIn) shareMarks(id, done);
      }
    });
    return () => {
      gone = true;
      window.removeEventListener(MARKS_EVENT, onMarks);
    };
  }, [id]);

  /** ORDER 695: Keep and Interested store on the candidate's profile; without an account the account window opens. A second press takes it back. */
  async function mark(kind: MarkKind) {
    if (busy.current) return;
    busy.current = true;
    setMarkFailed(false);
    try {
      if (!(await candidateSignedIn())) {
        setAccount(kind);
        return;
      }
      const done = await marksCall(id, { kind, on: !(kind === "keep" ? kept : interested) });
      if (!done) setMarkFailed(true);
      else if (!done.signedIn) {
        forgetCandidateSession();
        setAccount(kind);
      } else shareMarks(id, done);
    } finally {
      busy.current = false;
    }
  }

  // The candidate's own heart counts at once; the page's number may hold it already, or (kept for a
  // minute) not yet: a pressed heart never shows fewer than one.
  const heartsShown = heartCount === null ? null : Math.max(interested ? 1 : 0, heartCount + (interested ? 1 : 0) - (wasInterested ? 1 : 0));
  const sharesShown = shareCount === null ? null : shareCount + (sharedNow ? 1 : 0);
  return (
    <div className="mj-react" role="group" aria-label={t.actions}>
      <div className="mj-react-b">
        <button
          type="button"
          className="mj-ract"
          aria-pressed={interested}
          aria-label={heartsShown === null ? t.interested : `${t.interested}, ${t.heartsLabel(heartsShown)}`}
          onClick={() => void mark("interested")}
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
          onClick={() => void mark("keep")}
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
            const result = await shareFromPhone({ title, url: marketShareUrl(id, lang), place, pay, lang });
            if (result === "shared") {
              countSend();
              // Back from the sheet: the first comment waits in our window.
              setDialog("comment");
            }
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

      {markFailed ? (
        <p className="mj-err mj-react-err" role="alert">
          {t.markFailed}
        </p>
      ) : null}

      <AccountWindow id={id} kind={account} lang={lang} onClose={() => setAccount(null)} />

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

      <Dialog open={dialog === "send" || dialog === "comment"} onClose={() => setDialog(null)} title={t.sendTitle}>
        {dialog === "send" ? <p>{t.sendLead}</p> : null}
        {dialog ? <SharePanel job={{ title, url: marketShareUrl(id, lang), place, pay, lang }} onShare={countSend} afterPhone={dialog === "comment"} /> : null}
        <div className="mj-dlg-a">
          <button type="button" className="btn ghost" onClick={() => setDialog(null)}>
            {t.close}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
