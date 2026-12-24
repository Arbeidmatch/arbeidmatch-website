"use client";

import { useEffect, useState, type ReactNode } from "react";

import { jdTexts } from "@/lib/job-detail/texts";
import { JD_EVENT, anyPopupOpen, emit, onPopupsChanged } from "./popup-layer";

/**
 * ORDER 1285, DO 9, his words of 23 December 2026: "acele butoane de save views si like si share tre sa fie ca pe
 * glimt, unul peste altul in pozitie fixa". The page's own reaction buttons (views, like, share, save on our
 * jobs; interested, send, keep, pass on a market job) in a fixed column on the right, in the Glimt look, the gold
 * Help chat button last. The rail steps aside when the footer comes into view.
 *
 * A count the system does not have shows nothing (never an invented 0). The green dot and the ring of the Help
 * chat button mean the chat answers; until the help chat order lands there is no chat service, so neither shows.
 */
export function JdRail({ children, views, lang = "en", chatOnline = false }: { children: ReactNode; views?: number | null; lang?: string; chatOnline?: boolean }) {
  const t = jdTexts(lang);
  const [off, setOff] = useState(false);

  useEffect(() => {
    const check = () => {
      const foot = document.querySelector(".jd-helpbar") ?? document.querySelector("footer");
      if (!foot) return;
      // ORDER 1308 (CP-4): never while a window is open, so the button it returns to stays on the page.
      setOff(foot.getBoundingClientRect().top < window.innerHeight - 90 && !anyPopupOpen());
    };
    check();
    const stop = onPopupsChanged(check);
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      stop();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  // ORDER 1308 (CP-8): the band's real height (the market band has an extra line on a phone), for the rail and the
  // leave prompt that sit above it.
  useEffect(() => {
    const band = document.querySelector<HTMLElement>(".jd-pbar");
    if (!band || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--jd-band", `${Math.round(band.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(band);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--jd-band");
    };
  }, []);

  const v = typeof views === "number" && Number.isFinite(views) ? Math.max(0, Math.trunc(views)) : null;
  return (
    <div className={`jd-rail${off ? " off" : ""}`} aria-hidden={off || undefined}>
      {v !== null ? (
        <span className="jd-rb" role="img" aria-label={`${v} views`} style={{ order: 0 }}>
          <i className="jd-ri">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </i>
          <b>{v}</b>
        </span>
      ) : null}
      {children}
      <button
        type="button"
        className={`jd-rb jd-ask${chatOnline ? " online" : ""}`}
        aria-label={`${t.helpChat}: questions about this job`}
        tabIndex={off ? -1 : undefined}
        onClick={() => emit(JD_EVENT.ask)}
      >
        <i className="jd-ri">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
            <rect x="2.5" y="13" width="4" height="6" rx="1.5" />
            <rect x="17.5" y="13" width="4" height="6" rx="1.5" />
            <path d="M19.5 19v.5a2.5 2.5 0 0 1-2.5 2.5h-3" />
          </svg>
        </i>
        <b>{t.helpChat}</b>
      </button>
    </div>
  );
}

/** The envelope button of the bottom band: opens the job alerts window. */
export function JdAlertsButton({ lang = "en" }: { lang?: string }) {
  const t = jdTexts(lang);
  return (
    <button type="button" className="jd-btn ghost al" aria-label={t.alertsLabel} onClick={() => emit(JD_EVENT.alerts)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-10 6L2 7" />
      </svg>
      <span>{t.alerts}</span>
    </button>
  );
}

/** "See on the map" in the facts: opens View more and scrolls to the map. */
export function JdSeeOnMap({ lang = "en" }: { lang?: string }) {
  return (
    <a
      href="#where"
      onClick={(e) => {
        e.preventDefault();
        emit(JD_EVENT.map);
      }}
    >
      {jdTexts(lang).seeOnMap}
    </a>
  );
}
