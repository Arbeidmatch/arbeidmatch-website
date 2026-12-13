"use client";

import { useSyncExternalStore, type ReactNode } from "react";

import { LIST_VIEWS, VIEW_TEXTS, type ListView, type MarketLang } from "@/lib/market-jobs/i18n";

/**
 * ORDER 693: List, Cards or Compact, chosen by the visitor and remembered on
 * the device (localStorage, read safely); no account. First visit: Cards
 * (ORDER 709, his choice of 2 December 2026); a stored choice wins.
 */
export const VIEW_KEY = "am.jobs.view";
const EVENT = "am-jobs-view";
/** The choice of this visit when the browser refuses storage. */
let memo: ListView | null = null;

export const DEFAULT_VIEW: ListView = "cards";

export function parseListView(raw: unknown): ListView {
  return typeof raw === "string" && (LIST_VIEWS as readonly string[]).includes(raw) ? (raw as ListView) : DEFAULT_VIEW;
}

function read(): ListView {
  try {
    return parseListView(window.localStorage.getItem(VIEW_KEY));
  } catch {
    return DEFAULT_VIEW;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function saveListView(v: ListView): void {
  try {
    window.localStorage.setItem(VIEW_KEY, v);
  } catch {
    // A browser that refuses storage still switches for this visit.
    memo = v;
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The chosen view; the server and the first paint say Cards, then the device's choice. */
export function useListView(): [ListView, (v: ListView) => void] {
  const v = useSyncExternalStore(subscribe, () => memo ?? read(), () => DEFAULT_VIEW);
  return [v, saveListView];
}

const ICON: Record<ListView, ReactNode> = {
  list: (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="6" rx="1.5" />
      <rect x="3" y="14" width="18" height="6" rx="1.5" />
    </svg>
  ),
  cards: (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </svg>
  ),
  compact: (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 5h18M3 10h18M3 15h18M3 20h18" />
    </svg>
  ),
};

export function ListViewSwitch({ view, onChange, lang, className = "" }: { view: ListView; onChange: (v: ListView) => void; lang: MarketLang; className?: string }) {
  const t = VIEW_TEXTS[lang];
  return (
    <div className={`jv-vs ${className}`.trim()} role="group" aria-label={t.viewLabel}>
      {LIST_VIEWS.map((m) => (
        <button key={m} type="button" aria-pressed={m === view} onClick={() => onChange(m)}>
          {ICON[m]}
          {t.views[m]}
        </button>
      ))}
      {/* ORDER 820, board 3: Glimt as the fourth choice, only where the feed is on the page (GlimtGate); on a computer too since ORDER 857. */}
      <button type="button" className="jv-glimt" onClick={() => window.dispatchEvent(new Event("am-glimt-open"))}>
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: "#C9A84C", boxShadow: "0 0 8px #C9A84C" }} />
        Glimt
      </button>
    </div>
  );
}
