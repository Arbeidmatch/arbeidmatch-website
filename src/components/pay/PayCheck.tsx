"use client";

import { useEffect, useRef, useState } from "react";

import {
  again,
  answer,
  answersToGo,
  back,
  bigParts,
  buildingHourLines,
  buildingPayLines,
  buildingSteps,
  compareWithHome,
  dec,
  fieldsOf,
  firstQuestion,
  initialState,
  k2,
  LEVELS,
  lineOf,
  nf,
  noLanguage,
  resultFor,
  RESULT_Q,
  sheetSections,
  showsFigure,
  start,
  typedPay,
  weekHours,
  type FlowState,
  type PayLang,
  type QuestionKey,
  type SectionKey,
  type SheetLine,
} from "@/lib/pay/pure";
import { CERT_OPTIONS, CERT_SUMMARY, EXP_LABEL, LEVEL_LABEL, TEXTS, fieldName } from "@/lib/pay/texts";
import { CURRENCIES, EXPERIENCES, type Currency, type PayJob, type PayPayload, type PayTrade } from "@/lib/pay/types";

import { PAY_CSS } from "./pay-css";

/**
 * THE PAY CHECK (ORDER 697), as the approved mockup of 2 December 2026 behaves:
 * the blank slip, one question per screen, the figure only after the last
 * answer, "How this is calculated", "Try another trade", then the real jobs.
 *
 * Privacy (step 13): what a visitor answers and types lives in this component's
 * state only. Nothing is stored or sent; the next step opens the site's
 * existing registration, which asks its own consent.
 */

export type PayJobs = Record<string, { count: number; first: PayJob[] }>;

export type PayCheckProps = {
  payload: PayPayload;
  given: string | null;
  lang: PayLang;
  jobs: PayJobs;
  registerHref: string;
  employersHref: string;
  newsletterHref: string;
  langHref: Record<PayLang, string>;
  /** For the tests: start from a given state. */
  initial?: FlowState;
};

export default function PayCheck(props: PayCheckProps) {
  const { payload, lang, jobs } = props;
  const T = TEXTS[lang];
  const givenTrade = props.given ? payload.trades.find((t) => t.key === props.given) ?? null : null;
  const [s, setS] = useState<FlowState>(() => props.initial ?? initialState(payload, givenTrade));
  const [counting, setCounting] = useState<number | null>(null);
  // Each last answer starts one count; the animation is keyed on it, never on its own frames.
  const [countRun, setCountRun] = useState(0);
  const [reveal, setReveal] = useState(false);
  const topRef = useRef<HTMLDivElement | null>(null);
  const viewKey = `${s.step}|${s.q}`;
  const lastView = useRef(viewKey);

  const trade = payload.trades.find((t) => t.key === s.trade) ?? payload.trades[0];
  const atResult = showsFigure(s);
  const r = trade ? resultFor(trade, s.cert, s.exp) : null;
  const target = r ? bigParts(r.hourly).whole : 0;

  // After the last answer the figure counts up once from zero.
  useEffect(() => {
    if (countRun === 0 || !atResult) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setCounting(null));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    let t0 = 0;
    const tick = (t: number) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / 1100);
      setCounting(k < 1 ? Math.max(1, Math.round(target * (1 - Math.pow(1 - k, 3)))) : null);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [countRun]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new screen starts at the top of the tool.
  useEffect(() => {
    if (lastView.current === viewKey) return;
    lastView.current = viewKey;
    const el = topRef.current;
    if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 8), behavior: "auto" });
  }, [viewKey]);

  if (!trade || !r) return null;

  const fields = fieldsOf(payload);
  const label = (t: PayTrade) => (lang === "no" ? t.labelNo : t.labelEn);
  const tradeLabel = label(trade);
  const known = Boolean(s.touched.trade) || s.given;
  const togo = answersToGo(s);
  const jobInfo = trade.jobTradeKey ? jobs[trade.jobTradeKey] ?? { count: 0, first: [] } : { count: 0, first: [] };
  const fx = payload.fx[s.cur];
  const home = typedPay(s.home);
  const travel = trade.building && payload.travel && s.zone > 0 ? (s.drive === "own" ? payload.travel.own : payload.travel.employer)[s.zone] ?? 0 : 0;
  const tools = trade.building && s.tools && trade.toolsMonth !== null ? trade.toolsMonth : 0;
  const week = dec(weekHours(payload.monthHours), lang);
  const taxPct = k2(payload.tax.rate * 100);

  const set = (patch: Partial<FlowState>) => setS((x) => ({ ...x, ...patch }));
  const onAnswer = (key: QuestionKey, v: string) => {
    const next = answer(s, payload, key, v);
    setS(next);
    if (showsFigure(next)) {
      setCounting(0);
      setCountRun((n) => n + 1);
      setReveal(true);
    }
  };

  /* ------------------------------------------------------------ the slip */

  const ghost = (
    <div className={`slip ghost${s.q === -1 ? " teaser" : ""}`}>
      <div className="ttl">
        <span>{T.slipTitle}</span>
        <span>{known ? tradeLabel.toUpperCase() : T.yourTrade}</span>
      </div>
      <div className="unit">{T.togo(togo)}</div>
      <div className="big">
        ?<small>kr</small>
      </div>
      <div className="row">
        <span>{T.typicalMonth}</span>
        <span>&middot;&middot;&middot;</span>
      </div>
      <div className="row sum">
        <span>{T.netMonth}</span>
        <span>&middot;&middot;&middot;</span>
      </div>
    </div>
  );

  const cmp = () => {
    if (home === null || !fx) return <div className="x ghost">?&times;</div>;
    const c = compareWithHome(r, home, fx.nokPerUnit);
    if (c.kind === "zero")
      return (
        <>
          <div className="x">&infin;&times;</div>
          <span className="joke">{T.zero}</span>
        </>
      );
    if (c.kind === "close")
      return (
        <>
          <div className="sen">{c.middle ? T.middle : T.close}</div>
          <span>
            {nf(c.amountInCurrency, lang)} {s.cur}
          </span>
        </>
      );
    if (c.kind === "times")
      return (
        <>
          <div className="x">{c.times.toFixed(1)}&times;</div>
          <span>
            {nf(c.netInCurrency, lang)} {s.cur}
          </span>
        </>
      );
    return <div className="x ghost">?&times;</div>;
  };

  const big = bigParts(r.hourly);
  const slip = (
    <div className={`slip${reveal ? " reveal" : ""}`} data-testid="pay-slip">
      <div className="ttl">
        <span>{T.slipTitle}</span>
        <span>{tradeLabel.toUpperCase()}</span>
      </div>
      <div className="unit">{r.kind === "legal" ? T.unitLegal : T.unitTypical}</div>
      <div className="big">
        <span data-testid="pay-hourly">{counting ?? big.whole}</span>
        <small>{big.ore ? `,${big.ore} ` : ""}kr</small>
      </div>
      {r.month ? (
        <div className="row">
          <span>{T.typicalMonth}</span>
          <span data-testid="pay-month">
            {nf(r.month.low, lang)} - {nf(r.month.high, lang)}
          </span>
        </div>
      ) : (
        <div className="row off">
          <span>{T.typicalMonth}</span>
          <span>{T.notCounted}</span>
        </div>
      )}
      {tools ? (
        <div className="row">
          <span>{T.ownTools}</span>
          <span>+ {nf(tools, lang)}</span>
        </div>
      ) : null}
      {travel ? (
        <div className="row">
          <span>{T.travelDay}</span>
          <span>+ {k2(travel)}</span>
        </div>
      ) : null}
      {r.net ? (
        <>
          <div className="row sum">
            <span>{T.netMonth}</span>
            <span data-testid="pay-net">{"amount" in r.net ? `${nf(r.net.amount, lang)} kr` : T.netIndividual}</span>
          </div>
          <div className="ex" style={{ marginTop: 0 }}>
            {"amount" in r.net ? T.netBasis(r.net.basis === "legal", week, taxPct) : T.netIndividualBasis}
            {r.month ? ` ${T.monthSource(r.month.year)}` : ""}
          </div>
        </>
      ) : null}
      <div className="home">
        <label htmlFor="pc-home">
          {T.homeLabel} <em>{T.homeUnit}</em>
        </label>
        <div className="in">
          <input
            id="pc-home"
            className="lift"
            type="number"
            inputMode="numeric"
            min={0}
            autoComplete="off"
            placeholder={T.homePlaceholder}
            value={s.home}
            onChange={(e) => set({ home: e.target.value })}
          />
          <select aria-label={T.currency} value={s.cur} onChange={(e) => set({ cur: e.target.value as Currency })}>
            {CURRENCIES.filter((c) => payload.fx[c]).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="cmp" data-testid="pay-cmp">
          {cmp()}
        </div>
      </div>
      {jobInfo.count > 0 ? (
        <div className="demand">
          <i />
          {T.openJobs(jobInfo.count)}
        </div>
      ) : null}
    </div>
  );

  /* ----------------------------------------------------------- the sheet */

  const L = (l: SheetLine, i: number) => (
    <div className="ln" key={i}>
      {l.href ? (
        <a href={l.href} target="_blank" rel="noopener noreferrer">
          {l.text}
        </a>
      ) : (
        l.text
      )}
      {l.tag ? <em>{l.tag}</em> : null}
    </div>
  );
  const note = (text: string) => (
    <div className="ln note" key={`n-${text}`}>
      {text}
    </div>
  );
  const chips = (opts: { v: string; label: string; on: boolean; onClick: () => void }[]) => (
    <div className="chips">
      {opts.map((o) => (
        <button key={o.v} type="button" aria-pressed={o.on} onClick={o.onClick}>
          {o.label}
        </button>
      ))}
    </div>
  );

  const sectionBody = (k: SectionKey) => {
    if (k === "ot") {
      const lines: SheetLine[] = [];
      const hours = trade.building ? buildingHourLines(payload) : [];
      const weekLine = hours.find((l) => l.key === "fob_week_hours");
      if (weekLine) lines.push(lineOf(weekLine, lang));
      for (const l of payload.lines.general) lines.push(lineOf(l, lang));
      if (r.kind === "legal" && r.overtime.least !== undefined) lines.push({ text: T.overtimeLeast(k2(r.overtime.least)), tag: "LAW" });
      for (const l of hours) if (l !== weekLine) lines.push(lineOf(l, lang));
      if (r.overtime.at50 !== undefined && r.overtime.at100 !== undefined) {
        lines.push({ text: T.overtimeBuilding(k2(r.overtime.at50), k2(r.overtime.at100)), tag: "AGREEMENT" });
      }
      return (
        <>
          {lines.map(L)}
          {lines.some((l) => l.tag === "AGREEMENT") ? note(T.agreementBound) : null}
        </>
      );
    }
    if (k === "add") {
      const zones = payload.travel?.zones ?? [];
      return (
        <>
          {zones.length ? (
            <>
              <div className="lb">{T.zoneLabel}</div>
              {chips(zones.map((z, i) => ({ v: String(i), label: lang === "no" ? z.no : z.en, on: s.zone === i, onClick: () => set({ zone: i }) })))}
              {s.zone > 0 ? (
                <div style={{ marginTop: 8 }}>
                  {chips(
                    (["own", "employer"] as const).map((d) => ({ v: d, label: T.drive[d], on: s.drive === d, onClick: () => set({ drive: d }) })),
                  )}
                </div>
              ) : null}
              {L({ text: travel ? T.travelAdds(k2(travel)) : T.travelNone, tag: "AGREEMENT" }, 0)}
            </>
          ) : null}
          {trade.toolsRate !== null ? (
            <>
              <div className="lb">{T.toolsQ}</div>
              {chips([
                { v: "y", label: T.yes, on: s.tools, onClick: () => set({ tools: true }) },
                { v: "n", label: T.no, on: !s.tools, onClick: () => set({ tools: false }) },
              ])}
              {L({ text: tools ? T.toolsAdds(nf(tools, lang)) : T.toolsRate(k2(trade.toolsRate)), tag: "AGREEMENT" }, 1)}
            </>
          ) : null}
          {note(T.agreementBound)}
        </>
      );
    }
    if (k === "mv") {
      const lines: SheetLine[] = [];
      const steps = buildingSteps(trade);
      if (trade.building) {
        if (steps) {
          lines.push({ text: T.certStep(k2(steps.cert)), tag: "LAW" });
          lines.push({ text: T.yearStep(k2(steps.year)), tag: "LAW" });
        }
        for (const l of buildingPayLines(payload)) lines.push(lineOf(l, lang));
      } else if (trade.sector) {
        for (const t of trade.tiers ?? []) {
          const name = lang === "no" ? t.labelNo : t.labelEn;
          lines.push({ text: t.isSupplement ? T.supplementLine(name, k2(t.rate)) : T.tierLine(name, k2(t.rate)), tag: "LAW" });
        }
        for (const l of payload.lines.sector[trade.sector.key] ?? []) lines.push(lineOf(l, lang));
      }
      if (!trade.building) lines.push({ text: T.leadOther, tag: null });
      lines.push({ text: T.language, tag: null });
      return (
        <>
          {lines.map(L)}
          {lines.some((l) => l.tag === "AGREEMENT") ? note(T.agreementBound) : null}
        </>
      );
    }
    if (k === "work" && trade.role) {
      const items = lang === "no" ? trade.role.no : trade.role.en;
      return (
        <>
          {items.map((x, i) => L({ text: x, tag: null }, i))}
          {L({ text: T.curriculum, tag: null, href: trade.role.sourceUrl }, items.length)}
        </>
      );
    }
    // Sources: each with its date and a link.
    const src: SheetLine[] = [];
    const dated = (title: string, date: string) => `${title} (${date})`;
    for (const x of trade.sources) src.push({ text: dated(x.title, x.date), tag: null, href: x.url });
    if (trade.building) for (const x of payload.sources.building) src.push({ text: `${dated(x.title, x.date)}, ${T.srcAgreement}`, tag: null, href: x.url });
    for (const x of payload.sources.general) src.push({ text: dated(x.title, x.date), tag: null, href: x.url });
    if (fx) src.push({ text: T.srcRates(fx.date), tag: null, href: "https://www.norges-bank.no/en/topics/Statistics/exchange_rates/" });
    src.push({ text: T.srcMonth(week, dec(payload.monthHours, lang)), tag: null });
    if (trade.building) src.push({ text: T.srcSkilled, tag: null });
    if (r.kind === "typical") src.push({ text: T.srcTypicalHour(dec(payload.monthHours, lang)), tag: null });
    return <>{src.map(L)}</>;
  };

  const sections = sheetSections(trade);
  const sheet = s.how ? (
    <div
      className="pop"
      onClick={(e) => {
        if (e.target === e.currentTarget) set({ how: false });
      }}
    >
      <div className="sheet wide" role="dialog" aria-modal="true" aria-label={T.howTitle}>
        <button type="button" className="px" aria-label={T.close_} onClick={() => set({ how: false })}>
          &times;
        </button>
        <h3>{T.howTitle}</h3>
        <p className="for">{tradeLabel}</p>
        {sections.map((k) => (
          <div key={k}>
            <button type="button" className="acc" aria-expanded={s.acc === k} onClick={() => set({ acc: s.acc === k ? "" : k })}>
              <span>{k === "work" ? T.sections.work(tradeLabel) : T.sections[k]}</span>
              <span>{s.acc === k ? "−" : "+"}</span>
            </button>
            {s.acc === k ? <div className="accb">{sectionBody(k)}</div> : null}
          </div>
        ))}
      </div>
    </div>
  ) : null;

  /* ---------------------------------------------------------- the screens */

  let screen: React.ReactNode;
  let screenClass = "screen";
  if (s.step === 0 && s.q === -1) {
    const [a, b] = T.introHead(s.given ? tradeLabel : null);
    screen = (
      <>
        <div className="a-head">
          <h2>
            {a} <em>{b}</em>
          </h2>
          <p className="sub">{T.introSub(s.given ? 4 : 6)}</p>
        </div>
        <div className="a-side">{ghost}</div>
        <div className="a-body">
          <div className="acts introbtn">
            <button type="button" className="btn go" onClick={() => setS(start)}>
              {T.seeMySalary}
            </button>
          </div>
        </div>
      </>
    );
  } else if (s.step === 0 && s.q < RESULT_Q) {
    const key = (["field", "trade", "exp", "cert", "eng", "nor"] as const)[s.q] as QuestionKey;
    const opts: { v: string; b: string; s?: string }[] =
      key === "field"
        ? fields.map((f) => ({ v: f.field, b: fieldName(f.field, lang) }))
        : key === "trade"
          ? (fields.find((f) => f.field === s.field)?.trades ?? []).map((t) => ({ v: t.key, b: label(t) }))
          : key === "exp"
            ? EXPERIENCES.map((e) => ({ v: e, b: EXP_LABEL[lang][e] }))
            : key === "cert"
              ? CERT_OPTIONS[lang]
              : LEVELS.map((l) => ({ v: l, b: LEVEL_LABEL[lang][l] }));
    const cur = key === "field" ? s.field : key === "trade" ? s.trade : s[key];
    const q0 = firstQuestion(s);
    screenClass += " s-ob";
    screen = (
      <>
        <div className="a-head">
          <div className="eyebrow">{T.eyebrow}</div>
          <div className="obp">
            <i style={{ width: `${((s.q + 1 - q0) / (RESULT_Q - q0)) * 100}%` }} />
          </div>
          <h2 className="obq">{T.questions[key]}</h2>
        </div>
        <div className="a-body">
          <div className="tick">
            <span>{T.togo(togo)}</span>
            <span>{known ? tradeLabel.toUpperCase() : ""}</span>
          </div>
          <div className={`obs${opts.length > 4 ? " two" : ""}${s.q === 0 ? " one" : ""}`}>
            {opts.map((o) => (
              <button
                key={o.v}
                type="button"
                className="ob"
                aria-pressed={Boolean(s.touched[key]) && o.v === cur}
                onClick={() => onAnswer(key, o.v)}
              >
                <b>{o.b}</b>
                {o.s ? <small>{o.s}</small> : null}
              </button>
            ))}
          </div>
        </div>
        <div className="a-side obside">{ghost}</div>
      </>
    );
  } else if (s.step === 0) {
    const box = r.skilledBox;
    screen = (
      <>
        <div className="a-head">
          <h2>
            {T.resultHead[0]} <em>{T.resultHead[1]}</em>
          </h2>
        </div>
        <div className="a-side">{slip}</div>
        <div className="a-body">
          <div className="sumr">
            <span>{tradeLabel}</span>
            <span>{EXP_LABEL[lang][s.exp]}</span>
            <span>{CERT_SUMMARY[lang][s.cert]}</span>
            <button type="button" className="link" style={{ margin: 0 }} onClick={() => {
                setReveal(false);
                set({ q: firstQuestion(s), how: false });
              }}>
              {T.change}
            </button>
          </div>
          {noLanguage(s) ? (
            <div className="stop">
              <b>{T.noLanguage[0]}</b>
              {T.noLanguage[1]}
            </div>
          ) : null}
          {box && s.cert === "own" ? (
            <div className="stop" data-testid="pay-skilled-box">
              {(() => {
                const [h, t] = box.building ? T.buildingBox(k2(box.currentRate), k2(box.skilledRate)) : T.skilledBox(k2(box.skilledRate), k2(box.currentRate));
                return (
                  <>
                    <b>{h}</b>
                    {t}
                  </>
                );
              })()}
            </div>
          ) : null}
          <button type="button" className="pathc" style={{ marginTop: 22 }} onClick={() => set({ how: true, acc: s.acc || "ot" })}>
            <b>{T.howTitle}</b>
            <span>{T.howSub({ add: trade.building, work: Boolean(trade.role) })}</span>
          </button>
          <p className="fine">{T.officialFigures}</p>
          <div className="acts">
            <button type="button" className="btn out" onClick={() => {
                setReveal(false);
                setS(again);
              }}>
              {T.again}
            </button>
          </div>
          {sheet}
        </div>
      </>
    );
  } else {
    screenClass += " s-rev";
    screen = (
      <>
        <div className="a-head">
          <h2>
            {T.readyHead[0]} <em>{T.readyHead[1]}</em>
          </h2>
        </div>
        <div className="a-body">
          {jobInfo.count > 0 ? (
            <>
              <div className="huge" data-testid="pay-job-count">
                {jobInfo.count}
              </div>
              <div className="hugecap">{T.jobsCount(tradeLabel)}</div>
            </>
          ) : (
            <>
              <p className="sub" data-testid="pay-no-jobs">
                {T.noJobs(tradeLabel)}
              </p>
              <div className="acts">
                <a className="btn out" href={props.newsletterHref}>
                  {T.newsletter}
                </a>
              </div>
            </>
          )}
        </div>
        <div className="a-side">
          <div className="job own">
            <span>
              <em className="ours">{T.readyCard[0]}</em>
              <b>{tradeLabel}, Norway</b>
              <small>{T.readyCard[1]}</small>
            </span>
            <span className="rb">{T.readyTag}</span>
          </div>
          {jobInfo.first.length ? (
            <>
              <div className="q">{T.openNow}</div>
              {jobInfo.first.map((j) => (
                <a key={j.id} className="job" href={j.href}>
                  <span>
                    <b>{j.title}</b>
                    <small>{j.place}</small>
                  </span>
                  <span aria-hidden="true">&rsaquo;</span>
                </a>
              ))}
            </>
          ) : null}
        </div>
      </>
    );
  }

  const blocked = noLanguage(s);
  const showNav = !(s.step === 0 && s.q === -1);
  const showNext = (s.step === 0 && atResult) || s.step === 1;

  return (
    <div className="pc" ref={topRef}>
      <style dangerouslySetInnerHTML={{ __html: PAY_CSS }} />
      <div className="frame">
        <div className="site">
          <div className="hd">
            <span className="logo">
              <img className="coin" src="/brand/arbeidmatch-a-emblem.png" alt="ArbeidMatch Norge" width={30} height={30} />ArbeidMatch
            </span>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span className="lng">
                {lang === "en" ? <b>EN</b> : <a href={props.langHref.en}>EN</a>}
                {lang === "no" ? <b>NO</b> : <a href={props.langHref.no}>NO</a>}
              </span>
              <a className="flip" href={props.employersHref}>
                {T.hiring} &rarr;
              </a>
            </span>
          </div>
          <div className="trust">
            <span>{T.trust[0]}</span>
            <span>{T.trust[1]}</span>
          </div>
          <div className="rail">
            {T.rail.map((x, i) => (
              <div key={x} className={`${i <= s.step ? "on" : ""}${i === s.step ? " now" : ""}`}>
                {x}
              </div>
            ))}
          </div>
          <div className={screenClass} data-testid={`pay-screen-${s.step}-${s.q}`}>
            {screen}
          </div>
          {showNav ? (
            <div className="nav">
              <button type="button" className="btn out backbtn" onClick={() => setS(back)}>
                {T.back}
              </button>
              {showNext ? (
                s.step === 0 ? (
                  <button type="button" className="btn go" disabled={blocked} onClick={() => set({ step: 1, how: false })}>
                    {T.next[0]}
                  </button>
                ) : (
                  <a className="btn go" href={props.registerHref} aria-disabled={blocked}>
                    {T.toSignUp}
                  </a>
                )
              ) : null}
            </div>
          ) : null}
          <div className="foot">{T.foot}</div>
        </div>
      </div>
    </div>
  );
}
