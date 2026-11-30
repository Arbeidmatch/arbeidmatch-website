"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { CreateProfile } from "@/components/candidate-login/CandidateLoginScreen";
import { Icon } from "@/components/site/Icon";
import { MARKET_TEXTS, fitQuestionText, floorSourceText, marketLangHref, type MarketLang } from "@/lib/market-jobs/i18n";
import { marketJobPath, marketSignInPath, PASS_REASONS, PAY_WEEKS, payMonth, REPORT_REASONS, spacedNumber, type MarketEventInput, type PayWeek } from "@/lib/market-jobs/pure";
import type { FitAnswer, FitQuestion, StartingPay } from "@/lib/market-jobs/types";

/**
 * How soon a report is checked, as the approved board promises it. The RecOS
 * numbers registry (ORDER 302) has no key for this promise yet; until it has,
 * this is the one place it is set, and it should move there.
 */
const REPORT_CHECK_DAYS = 1;

/** The address a shared job carries: the public site, the same on the server and in the browser. */
const SITE = "https://www.arbeidmatch.no";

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
    // A press that leaves the page (Recommend me, Check source) still arrives.
    keepalive: true,
  })
    .then((res) => res.ok)
    .catch(() => false);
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
  lang = "en",
}: {
  id: string;
  title: string;
  place: string | null;
  minimum: StartingPay;
  fit?: FitQuestion[];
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
      <button type="button" className="btn navy" onClick={() => setOpen(true)}>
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

/** Check source: the only place the source of the advert is named. */
export function CheckSourceButton({ id, url, lang = "en" }: { id: string; url: string; lang?: MarketLang }) {
  const t = MARKET_TEXTS[lang];
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn ghost" onClick={() => setOpen(true)}>
        {t.checkSource}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.checkSource}>
        <p>{t.sourceOpens}</p>
        <p>{t.sourceDirect}</p>
        <div className="mj-dlg-a">
          <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
            {t.back}
          </button>
          <button
            type="button"
            className="btn navy"
            onClick={() => {
              void postEvent(id, { kind: "check_source" });
              window.open(url, "_blank", "noopener,noreferrer");
              setOpen(false);
            }}
          >
            {t.continue}
          </button>
        </div>
      </Dialog>
    </>
  );
}

/**
 * Register in the same window (ORDER 514, rule 14b; board 7): the one entry
 * gate, drawn inside the job's window, with the job as its source. The letter
 * confirms the e-mail, the onboarding follows, and RecOS saves the request for
 * this job with the profile (rule 20), so nobody leaves the page to register.
 */
function RegisterHere({ id, lang }: { id: string; lang: MarketLang }) {
  return (
    <>
      <p className="mj-reg-lead">{MARKET_TEXTS[lang].registerLead}</p>
      {/* The one entry gate speaks English and Norwegian; a Romanian page opens it in English. */}
      <CreateProfile lang={lang === "no" ? "no" : "en"} params={new URLSearchParams({ job: id })} onSignIn={() => window.location.assign(marketSignInPath(id))} embedded />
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
function FitDialog({ id, questions, open, onClose, lang }: { id: string; questions: FitQuestion[]; open: boolean; onClose: () => void; lang: MarketLang }) {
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
        <RegisterHere id={id} lang={lang} />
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
              <a href={marketLangHref(marketJobPath(j.id), lang)}>
                {j.title}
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
}: {
  id: string;
  fit?: FitQuestion[];
  className?: string;
  label?: string;
  lang?: MarketLang;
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
            <RegisterHere id={id} lang={lang} />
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
      {open ? <FitDialog id={id} questions={fit} open={open} onClose={() => setOpen(false)} lang={lang} /> : null}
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
            <p role="status">{t.reportThanks(t.workingDays(REPORT_CHECK_DAYS))}</p>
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

function ShareLinks({ id, title, onShare, lang }: { id: string; title: string; onShare: () => void; lang: MarketLang }) {
  const t = MARKET_TEXTS[lang];
  const [copied, setCopied] = useState(false);
  const url = `${SITE}${marketLangHref(marketJobPath(id), lang)}`;
  const text = `${title}: ${url}`;
  return (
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
          onShare();
        }}
      >
        {copied ? t.linkCopied : t.copyLink}
      </button>
      <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={onShare}>
        WhatsApp
      </a>
      <a className="btn ghost" href={`fb-messenger://share/?link=${encodeURIComponent(url)}`} onClick={onShare}>
        Messenger
      </a>
      <a className="btn ghost" href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`} onClick={onShare}>
        {t.email}
      </a>
      <span className="sr-only" role="status">
        {copied ? t.linkCopied : ""}
      </span>
    </div>
  );
}

/**
 * Keep, Interested, Pass and Send, with Hide and Actions. Open on a computer,
 * hidden on a phone until Actions is pressed (CSS decides until the visitor does).
 */
export function MarketActionRail({ id, title, lang = "en" }: { id: string; title: string; lang?: MarketLang }) {
  const t = MARKET_TEXTS[lang];
  const [open, setOpen] = useState<boolean | null>(null);
  const [kept, setKept] = useState(false);
  const [interested, setInterested] = useState(false);
  const [passed, setPassed] = useState(false);
  const [dialog, setDialog] = useState<"pass" | "send" | null>(null);
  const shared = useRef(false);
  const state = open === null ? "auto" : open ? "open" : "closed";
  return (
    <div className="mj-rail" data-open={state}>
      <div className="mj-rail-b" id={`mj-actions-${id}`}>
        <button
          type="button"
          className="mj-act"
          aria-pressed={kept}
          onClick={() => {
            if (!kept) void postEvent(id, { kind: "keep" });
            setKept(true);
          }}
        >
          <Icon name="badge" />
          {kept ? t.kept : t.keep}
        </button>
        <button
          type="button"
          className="mj-act"
          aria-pressed={interested}
          onClick={() => {
            if (!interested) void postEvent(id, { kind: "interested" });
            setInterested(true);
          }}
        >
          <Icon name="check" />
          {t.interested}
        </button>
        <button type="button" className="mj-act" aria-pressed={passed} onClick={() => setDialog("pass")}>
          <Icon name="x" />
          {passed ? t.passed : t.pass}
        </button>
        <button type="button" className="mj-act" onClick={() => setDialog("send")}>
          <Icon name="arrow" />
          {t.send}
        </button>
      </div>
      <button
        type="button"
        className="mj-rail-t"
        aria-controls={`mj-actions-${id}`}
        aria-expanded={state === "open" ? true : state === "closed" ? false : undefined}
        onClick={() => {
          const shownNow = open ?? window.matchMedia("(min-width: 761px)").matches;
          setOpen(!shownNow);
        }}
      >
        <span className="mj-hide">{t.hide}</span>
        <span className="mj-show">{t.actions}</span>
      </button>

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
          onShare={() => {
            if (shared.current) return;
            shared.current = true;
            void postEvent(id, { kind: "send" });
          }}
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
