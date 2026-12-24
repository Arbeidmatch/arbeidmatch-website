"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";

import { SITE_PATHS } from "@/components/site/siteNav";
import { signUpForAlerts } from "@/lib/job-alerts-signup";
import {
  ALERTS_SUBSCRIBED_KEY,
  LEAVE_SHOWN_KEY,
  isFastScrollUp,
  isTopExit,
  mayShowLeave,
  storedTime,
  type ScrollSample,
} from "@/lib/job-detail/leave-rules";
import type { JobFacts } from "@/lib/help-chat/answer";
import { TRADES } from "@/lib/trades";
import { JD_EVENT, anyPopupOpen, usePopupLayer } from "./popup-layer";
import { JdContact } from "./JdContact";

/**
 * ORDER 1285, DO 11, 12, 13: the popups of the job page.
 *
 * Job alerts (the envelope in the band, More choices in the leave prompt). ORDER 1308 (CP-1, CP-2): until the
 * subscriber model of the alerts order stores more, the window asks only what the existing subscription keeps -
 * one trade and the e-mail - with the two consents of the Job alerts sheet, and says that a new trade replaces the
 * one an address already has (/api/newsletter keeps one alert per e-mail). Country, city, distance, employment,
 * language, employer, salary and how often come back with that order.
 *
 * The leave prompt rises from the bottom when the visitor seems to leave (leave-rules.ts). The Help chat shell
 * opens and closes and points to Contact us; with the switch on (ORDER 1287) it answers (JdHelpChat).
 */

// ORDER 1287: the chat and its index load only when the panel opens with the switch on.
const JdHelpChat = dynamic(() => import("./JdHelpChat").then((m) => m.JdHelpChat), { ssr: false });

const ROLES = TRADES.map((t) => t.name);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Ctx = {
  kind: "own" | "market";
  trade: string | null;
  city: string | null;
  refId: string;
  /** ORDER 1308 (CP-9): the Contact us preset of this page (the own page asks about the application). */
  contactPreset?: string;
  /** ORDER 1287: the Help chat answers only with its switch on; off, the button opens the Contact us shell. */
  chat?: { on: boolean; facts: JobFacts };
};

async function saveAlert(email: string, trade: string, notifyConsent: boolean, dataConsent: boolean): Promise<string | null> {
  const r = await signUpForAlerts({ email, trade, notifyConsent, dataConsent });
  return r.ok ? null : r.error;
}

const REPLACES = "If this address already gets job alerts, this trade replaces the earlier one.";

/** The two consents of the Job alerts sheet (CandidateSheets.tsx), in the same words. */
function Consents({ cls, notify, setNotify, data, setData }: { cls: string; notify: boolean; setNotify: (v: boolean) => void; data: boolean; setData: (v: boolean) => void }) {
  return (
    <>
      <label className={cls}>
        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        <span>E-mail me new jobs in my trade. I can unsubscribe at any time.</span>
      </label>
      <label className={cls}>
        <input type="checkbox" checked={data} onChange={(e) => setData(e.target.checked)} />
        <span>
          I agree that ArbeidMatch stores my e-mail and trade to provide these alerts. Read the{" "}
          <a href={SITE_PATHS.privacy} target="_blank" rel="noopener">
            privacy notice
          </a>
          .
        </span>
      </label>
    </>
  );
}

const X = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export function JdPopups(ctx: Ctx) {
  const [alerts, setAlerts] = useState(false);
  const [ask, setAsk] = useState(false);
  const [leave, setLeave] = useState(false);

  useEffect(() => {
    const a = () => setAlerts(true);
    const q = () => setAsk((v) => !v);
    window.addEventListener(JD_EVENT.alerts, a);
    window.addEventListener(JD_EVENT.ask, q);
    return () => {
      window.removeEventListener(JD_EVENT.alerts, a);
      window.removeEventListener(JD_EVENT.ask, q);
    };
  }, []);

  useLeaveIntent(Boolean(ctx.trade), () => setLeave(true));

  return (
    <>
      {alerts ? <AlertsModal ctx={ctx} close={() => setAlerts(false)} /> : null}
      <JdContact kind={ctx.kind} about={[ctx.trade, ctx.city].filter(Boolean).join(", ") || null} refId={ctx.refId} />
      {ask ? (
        ctx.chat?.on ? <JdHelpChat facts={ctx.chat.facts} refId={ctx.refId} close={() => setAsk(false)} /> : <HelpChatShell ctx={ctx} close={() => setAsk(false)} />
      ) : null}
      {leave && ctx.trade ? (
        <LeavePrompt
          ctx={ctx}
          close={() => setLeave(false)}
          more={() => {
            setLeave(false);
            window.setTimeout(() => setAlerts(true), 260);
          }}
        />
      ) : null}
    </>
  );
}

/** Watches for the visitor leaving (DO 12) and fires once per page when the rules allow it. */
function useLeaveIntent(enabled: boolean, fire: () => void) {
  const fireRef = useRef(fire);
  fireRef.current = fire;
  useEffect(() => {
    if (!enabled) return;
    const openedAt = Date.now();
    let done = false;
    const read = (k: string) => {
      try {
        return window.localStorage.getItem(k);
      } catch {
        return null;
      }
    };
    const tryShow = () => {
      if (done) return;
      const ok = mayShowLeave({
        now: Date.now(),
        pageOpenedAt: openedAt,
        lastShownAt: storedTime(read(LEAVE_SHOWN_KEY)),
        subscribed: storedTime(read(ALERTS_SUBSCRIBED_KEY)) !== null,
        popupOpen: anyPopupOpen(),
      });
      if (!ok) return;
      done = true;
      try {
        window.localStorage.setItem(LEAVE_SHOWN_KEY, String(Date.now()));
      } catch {
        /* shown once on this page at least */
      }
      fireRef.current();
    };
    const onOut = (e: MouseEvent) => {
      if (isTopExit({ clientY: e.clientY, relatedTarget: e.relatedTarget })) tryShow();
    };
    const samples: ScrollSample[] = [];
    let deepest = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const t = performance.now();
      deepest = Math.max(deepest, y);
      samples.push({ y, t });
      while (samples.length > 0 && t - samples[0].t > 600) samples.shift();
      if (isFastScrollUp(samples, deepest)) tryShow();
    };
    document.addEventListener("mouseout", onOut);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("scroll", onScroll);
    };
  }, [enabled]);
}

function LeavePrompt({ ctx, close, more }: { ctx: Ctx; close: () => void; more: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  const [email, setEmail] = useState("");
  const [notify, setNotify] = useState(false);
  const [dataOk, setDataOk] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  usePopupLayer("leave", true, close, ref, false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(r);
  }, []);
  const trade = ctx.trade as string;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) return setError("Write a valid e-mail address.");
    if (!notify || !dataOk) return setError("Tick both boxes to start the alerts.");
    setError("");
    setBusy(true);
    const why = await saveAlert(email, trade, notify, dataOk);
    setBusy(false);
    if (why) return setError(why);
    setDone(true);
  };
  return (
    <>
      <div className="jd-backdrop" onClick={close} aria-hidden="true" />
      <aside ref={ref} className={`jd-leave${on ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="jd-lv-h">
        <button className="jd-lvx" type="button" onClick={close} aria-label="Close">
          {X}
        </button>
        <h3 id="jd-lv-h">New {trade.toLowerCase()} jobs by e-mail</h3>
        {done ? (
          <p role="status">Saved. We e-mail you new {trade.toLowerCase()} jobs. Every e-mail has a link to stop them.</p>
        ) : (
          <>
            <p>{REPLACES}</p>
            <form className="jd-lvf" onSubmit={submit} noValidate>
              <input type="email" placeholder="Your e-mail" aria-label="Your e-mail" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} data-autofocus />
              <button className="jd-btn gold" type="submit" disabled={busy}>
                Get alerts
              </button>
            </form>
            <Consents cls="jd-lvc" notify={notify} setNotify={setNotify} data={dataOk} setData={setDataOk} />
            {error ? (
              <p className="jd-lverr" role="alert">
                {error}
              </p>
            ) : null}
          </>
        )}
        <div className="jd-lvfoot">
          {done ? <span /> : (
            <button type="button" className="jd-lnk" onClick={more}>
              More choices
            </button>
          )}
          <button type="button" className="jd-lnk mutd" onClick={close}>
            {done ? "Close" : "No thanks"}
          </button>
        </div>
      </aside>
    </>
  );
}

function HelpChatShell({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const ref = useRef<HTMLElement>(null);
  usePopupLayer("ask", true, close, ref);
  const preset = ctx.contactPreset ?? `about=A job I saw${ctx.refId ? `;job=${ctx.refId}` : ""}`;
  return (
    <>
      <div className="jd-backdrop" onClick={close} aria-hidden="true" />
      <aside ref={ref} className="jd-askp" role="dialog" aria-modal="true" aria-labelledby="jd-ask-h">
        <div className="ah">
          <div>
            <b id="jd-ask-h">Help chat</b>
            <span>Questions about this job.</span>
          </div>
          <button className="jd-mx" type="button" onClick={close} aria-label="Close">
            {X}
          </button>
        </div>
        <div className="ab">
          <p>Write to us about this job or your application, and we reply by e-mail.</p>
          <p>
            <button type="button" className="jd-btn gold" data-sheet="message" data-sheet-set={preset} onClick={close}>
              Contact us
            </button>
          </p>
        </div>
      </aside>
    </>
  );
}

function Combo({
  label,
  placeholder,
  items,
  selected,
  setSelected,
  emptyHint,
}: {
  label: string;
  placeholder: string;
  items: ReadonlyArray<{ name: string; note?: string }>;
  selected: string[];
  setSelected: (v: string[]) => void;
  /** Shown instead of the list until something is typed (the city box). */
  emptyHint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [act, setAct] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const id = useMemo(() => `jd-c-${label.toLowerCase().replace(/\W+/g, "")}`, [label]);
  const query = q.trim().toLowerCase();
  const list = emptyHint && !query ? [] : items.filter((i) => !query || i.name.toLowerCase().split(/[\s-]/).some((w) => w.startsWith(query)) || i.name.toLowerCase().includes(query));
  const toggle = (n: string) => {
    setSelected(selected.includes(n) ? selected.filter((x) => x !== n) : [...selected, n]);
    setQ("");
  };
  return (
    <div
      ref={boxRef}
      className={`jd-combo${open ? " open" : ""}`}
      onBlur={() => window.setTimeout(() => {
        if (!boxRef.current?.contains(document.activeElement)) setOpen(false);
      }, 120)}
    >
      <div className="jd-cbox" onClick={() => boxRef.current?.querySelector("input")?.focus()}>
        {selected.map((n) => (
          <span key={n} className="jd-tok">
            {n}
            <button type="button" aria-label={`Remove ${n}`} onClick={(e) => {
              e.stopPropagation();
              setSelected(selected.filter((x) => x !== n));
            }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </span>
        ))}
        <input
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={id}
          autoComplete="off"
          placeholder={placeholder}
          value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setAct(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setAct((a) => Math.min(list.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setAct((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (list[act]) toggle(list[act].name);
            } else if (e.key === "Escape" && open) {
              e.preventDefault();
              setOpen(false);
            } else if (e.key === "Backspace" && !q && selected.length) {
              setSelected(selected.slice(0, -1));
            }
          }}
        />
        <svg className="jd-cchev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {open ? (
        <div className="jd-cpanel" role="listbox" id={id} aria-multiselectable="true">
          {emptyHint && !query ? <div className="jd-cempty">{emptyHint}</div> : null}
          {list.map((i, k) => (
            <div
              key={i.name}
              className={`jd-copt${k === act ? " act" : ""}`}
              role="option"
              aria-selected={selected.includes(i.name)}
              onMouseDown={(e) => {
                e.preventDefault();
                toggle(i.name);
              }}
            >
              <span>
                {i.name}
                {i.note ? <small className="cc">{i.note}</small> : null}
              </span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
          ))}
          {query && list.length === 0 ? <div className="jd-cempty">Nothing found with that name.</div> : null}
        </div>
      ) : null}
    </div>
  );
}

function AlertsModal({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  usePopupLayer("alerts", true, close, ref);
  const [roles, setRoles] = useState<string[]>(ctx.trade && ROLES.includes(ctx.trade) ? [ctx.trade] : []);
  const [email, setEmail] = useState("");
  const [notify, setNotify] = useState(false);
  const [dataOk, setDataOk] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const start = async () => {
    setError("");
    const trade = roles.find((r) => ROLES.includes(r));
    if (!trade) return setError("Choose a role.");
    if (!EMAIL.test(email.trim())) return setError("Write a valid e-mail address.");
    if (!notify || !dataOk) return setError("Tick both boxes to start the alerts.");
    setBusy(true);
    const why = await saveAlert(email, trade, notify, dataOk);
    setBusy(false);
    if (why) return setError(why);
    setDone(trade);
  };

  return (
    <div className="jd-modal">
      <div className="jd-mback" onClick={close} aria-hidden="true" />
      <div ref={ref} className="jd-mcard" role="dialog" aria-modal="true" aria-labelledby="jd-al-h">
        <button className="jd-mx" type="button" aria-label="Close" onClick={close}>
          {X}
        </button>
        <h2 id="jd-al-h">Job alerts</h2>
        {done ? (
          <div className="jd-done" role="status">
            <p className="jd-msub">Saved. We e-mail you new {done.toLowerCase()} jobs. Every e-mail has a link to stop them.</p>
            <button type="button" className="jd-btn gold" onClick={close} data-autofocus>
              Close
            </button>
          </div>
        ) : (
          <>
            <p className="jd-msub">New jobs in one role, by e-mail. {REPLACES}</p>
            <fieldset>
              <legend>Role</legend>
              {/* One role: the alert keeps one trade per e-mail, so a pick replaces the one before. */}
              <Combo label="Roles" placeholder="Choose a role, e.g. welder" items={ROLES.map((name) => ({ name }))} selected={roles} setSelected={(v) => setRoles(v.slice(-1))} />
            </fieldset>
            <label className="jd-em">
              <span>E-mail</span>
              <input type="email" placeholder="name@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <Consents cls="jd-cons" notify={notify} setNotify={setNotify} data={dataOk} setData={setDataOk} />
            <div className="jd-mfoot">
              {error ? (
                <p className="jd-merr" role="alert">
                  {error}
                </p>
              ) : null}
              <button className="jd-btn ghost" type="button" onClick={close}>
                Cancel
              </button>
              <button className="jd-btn gold" type="button" onClick={start} disabled={busy}>
                Start alerts
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
