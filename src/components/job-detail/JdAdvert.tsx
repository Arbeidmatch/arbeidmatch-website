"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import type { JdMap, MarketAdvertPayload, OwnAdvertPayload } from "@/lib/job-detail/advert-payload";
import { jdTexts } from "@/lib/job-detail/texts";
import { singleFlight } from "@/lib/job-detail/requests";
import { JD_EVENT } from "./popup-layer";

/**
 * ORDER 1285, DO 4, 6, 7: the advert with View more. The opening is printed by the page (children); the whole
 * advert, its language choice and its map arrive from /api/job-advert on the first press, which is counted once
 * per visit (session storage, no cookie). After a press the button becomes a quiet View less above the language
 * choice. How it works and Where the job is open one at a time. "See on the map" in the facts opens View more and
 * scrolls to the map.
 */

type Payload = OwnAdvertPayload | MarketAdvertPayload;

export function JdAdvert({
  kind,
  refId,
  lang = "en",
  children,
  note,
  howItWorks,
  className = "",
}: {
  kind: "own" | "market";
  refId: string;
  lang?: string;
  children: ReactNode;
  /** Shown under the button whether the advert is open or not (the "not heard from us" note). */
  note?: ReactNode;
  /** The How it works block of this job's kind, drawn inside the opened advert. */
  howItWorks: ReactNode;
  className?: string;
}) {
  const t = jdTexts(lang);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [data, setData] = useState<Payload | null>(null);
  const [shownLang, setShownLang] = useState<"en" | "no">("en");
  const sectionRef = useRef<HTMLElement>(null);
  const whereRef = useRef<HTMLDetailsElement>(null);

  const dataRef = useRef<Payload | null>(null);
  // ORDER 1308 (CP-6): one load in flight per visit; a second press (or See on the map) while it runs shares it,
  // so the advert is fetched and counted once.
  const [load] = useState(() =>
    singleFlight(async (): Promise<boolean> => {
      if (dataRef.current) return true;
      setBusy(true);
      setFailed(false);
      const key = `am-jd-more:${kind}:${refId}`;
      let first = true;
      try {
        first = !window.sessionStorage.getItem(key);
      } catch {
        /* private mode: count it */
      }
      const q = new URLSearchParams({ kind, ref: refId, lang });
      if (first) q.set("count", "1");
      try {
        const res = await fetch(`/api/job-advert?${q.toString()}`, { headers: { accept: "application/json" } });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as Payload;
        dataRef.current = body;
        setData(body);
        try {
          window.sessionStorage.setItem(key, "1");
        } catch {
          /* nothing to remember */
        }
        return true;
      } catch {
        setFailed(true);
        return false;
      } finally {
        setBusy(false);
      }
    }),
  );

  const toggle = async () => {
    if (open) {
      setOpen(false);
      sectionRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    if (await load()) setOpen(true);
  };

  useEffect(() => {
    const onMap = async () => {
      if (!(await load())) return;
      setOpen(true);
      window.setTimeout(() => {
        const where = whereRef.current;
        if (!where) return;
        where.open = true;
        where.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }, 60);
    };
    window.addEventListener(JD_EVENT.map, onMap);
    return () => window.removeEventListener(JD_EVENT.map, onMap);
  }, [load]);

  // One of How it works and Where the job is open at a time. "toggle" does not bubble, so it is caught on the way down.
  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    const onToggle = (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      if (!(d instanceof HTMLDetailsElement) || !d.open || !d.classList.contains("how")) return;
      root.querySelectorAll<HTMLDetailsElement>("details.how").forEach((o) => {
        if (o !== d) o.open = false;
      });
    };
    root.addEventListener("toggle", onToggle, true);
    return () => root.removeEventListener("toggle", onToggle, true);
  }, []);

  return (
    <section ref={sectionRef} className={`jd-sec jd-clip${open ? " open" : ""} ${className}`} style={{ scrollMarginTop: 96 }}>
      <div className="jd-teaser jd-prose">{children}</div>
      <button type="button" className="jd-more" aria-expanded={open} aria-busy={busy} onClick={toggle}>
        <span>{open ? t.viewLess : t.viewMore}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {failed ? (
        <p className="jd-err" role="alert">
          {t.loadFailed}
        </p>
      ) : null}
      {note}
      {open && data ? (
        <div className="jd-rest">
          {data.kind === "own" ? <OwnRest data={data} shown={shownLang} setShown={setShownLang} /> : <MarketRest data={data} />}
          {howItWorks}
          {data.map ? <Where map={data.map} lang={lang} detailsRef={whereRef} /> : null}
          {data.kind === "market" && data.note ? (
            <p className="jd-adnote">
              {data.note}{" "}
              {data.checkSourceUrl ? (
                <a href={data.checkSourceUrl} target="_blank" rel="noopener noreferrer">
                  {data.checkSource}
                </a>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function OwnRest({ data, shown, setShown }: { data: OwnAdvertPayload; shown: "en" | "no"; setShown: (l: "en" | "no") => void }) {
  const current = data.languages.find((l) => l.code === shown) ?? data.languages[0];
  if (!current) return null;
  return (
    <>
      {data.languages.length > 1 ? (
        <div className="jd-lsw" role="group" aria-label="Advert language">
          {data.languages.map((l) => (
            <button key={l.code} type="button" aria-pressed={l.code === current.code} onClick={() => setShown(l.code)}>
              {l.label}
            </button>
          ))}
        </div>
      ) : null}
      {/* Sanitised once, in the ATS (as the page printed it before ORDER 1285). */}
      <div className="jd-prose" lang={current.code === "no" ? "nb" : "en"} dangerouslySetInnerHTML={{ __html: current.html }} />
    </>
  );
}

function MarketRest({ data }: { data: MarketAdvertPayload }) {
  return (
    <div lang={data.textLang}>
      {data.sections.map((s) =>
        s.key === "about" ? (
          <div key={s.key} className="jd-prose">
            {s.paragraphs.map((p, i) => (
              <p key={`${i}-${p.slice(0, 20)}`}>{p}</p>
            ))}
          </div>
        ) : (
          <details key={s.key} className="jd-acc" open>
            <summary>{s.title}</summary>
            <div className="jd-prose">
              {s.paragraphs.map((p, i) => (
                <p key={`${i}-${p.slice(0, 20)}`}>{p}</p>
              ))}
              {s.items.length ? (
                <ul>
                  {s.items.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </details>
        ),
      )}
    </div>
  );
}

function Where({
  map,
  lang,
  detailsRef,
}: {
  map: JdMap;
  lang: string;
  detailsRef: React.RefObject<HTMLDetailsElement | null>;
}) {
  const t = jdTexts(lang);
  return (
    <details ref={detailsRef} className="jd-acc how where" style={{ scrollMarginTop: 96 }}>
      <summary>{t.whereTitle}</summary>
      <p className="jd-where-line">
        <span>{map.place}</span>
        <a href={map.open} target="_blank" rel="noopener noreferrer">
          {t.openMap}
        </a>
      </p>
      <div className="jd-map">
        {/* eslint-disable-next-line @next/next/no-img-element -- our own map picture, served by /api/job-map */}
        <img src={map.src} alt={t.mapAlt(map.place)} loading="lazy" decoding="async" />
        <svg className="pin" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
        </svg>
      </div>
      <p className="jd-map-note">{t.mapNote}</p>
    </details>
  );
}
