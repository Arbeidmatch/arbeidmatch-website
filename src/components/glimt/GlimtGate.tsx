"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";

import { cardImageAt, cardImageWidthFor } from "@/components/jobs/card-image";
import { VIEW_KEY } from "@/components/jobs/ListViewSwitch";
import type { GlimtJob, GlimtPayFacts } from "@/lib/glimt/feed";
import type { GlimtCards, GlimtTrade, PhoneJobView } from "@/lib/glimt/rules";
import { GlimtFeed } from "./GlimtFeed";

/**
 * Whether a phone opens the job list in Glimt (ORDER 820, steps 3 and 13).
 *
 * On a phone only, never on a computer: the setting in RecOS (Settings,
 * Website, Job view on phone) says which view a phone opens first, and a
 * visitor who picked a view keeps his own (the same device memory the
 * List/Cards/Compact switch writes). Glimt is also the fourth choice of that
 * switch. The back arrow closes the feed for this visit.
 *
 * ORDER 857: on a computer the Glimt choice is shown too, so a visitor can
 * open Glimt there (the computer layout of the boards of 8 December) and
 * leave it with Job list. Whether a computer opens in Glimt by itself is not
 * decided: a computer still opens the list.
 */
const PHONE = "(max-width: 760px)";
export const GATE_CSS = `.jv-glimt{display:none}
html[data-glimt="1"] .jv-glimt{display:inline-flex;align-items:center;gap:6px;font-weight:800}
html[data-glimt-open="1"],html[data-glimt-open="1"] body,html[data-glimt-wait="1"],html[data-glimt-wait="1"] body{overflow:hidden}
html[data-glimt-wait="1"] body::after{content:"";position:fixed;inset:0;z-index:2000;background:radial-gradient(60% 40% at 50% 42%,rgba(226,196,114,.16),transparent 70%),#050B12}
html[data-glimt-open="1"] .ams.sheet-host .scrim{z-index:1100}
html[data-glimt-open="1"] .ams.sheet-host .sheet{z-index:1101}`;

/**
 * His word, 19 December 2026: "View open jobs" opens Glimt straight away, with no list seen on the way. While Glimt
 * loads, a visit that will open in Glimt shows Glimt's own dark ground instead of the list. Run as early as the page
 * is read (a full load) and again before the first paint after an in-site link (useLayoutEffect).
 */
function opensInGlimt(phoneView: PhoneJobView): boolean {
  if (new URLSearchParams(window.location.search).get("view") === "glimt") return true;
  if (!window.matchMedia(PHONE).matches) return false;
  let chosen: string | null = null;
  try {
    chosen = window.localStorage.getItem(VIEW_KEY);
  } catch {
    chosen = null;
  }
  return chosen === "glimt" || (!chosen && phoneView === "glimt");
}
const waitScript = (phoneView: PhoneJobView) =>
  `try{var q=/[?&]view=glimt(&|$)/.test(location.search),p=matchMedia(${JSON.stringify(PHONE)}).matches,c=null;try{c=localStorage.getItem(${JSON.stringify(VIEW_KEY)})}catch(e){}if(q||(p&&(c==="glimt"||(!c&&${phoneView === "glimt" ? "true" : "false"}))))document.documentElement.dataset.glimtWait="1"}catch(e){}`;
const stopWaiting = () => {
  delete document.documentElement.dataset.glimtWait;
};

export function GlimtGate({
  count,
  jobsUrl,
  phoneView,
  cards,
  trades,
  pay,
  signInHref,
}: {
  /** How many jobs Glimt will show; with none, Glimt is not offered. */
  count: number;
  /** ORDER 1067: /jobs/glimt.json, the jobs loaded only when Glimt opens (?preview=1 for a staff preview). */
  jobsUrl: string;
  phoneView: PhoneJobView;
  cards: GlimtCards;
  trades: GlimtTrade[];
  pay: GlimtPayFacts;
  signInHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [jobs, setJobs] = useState<GlimtJob[] | null>(null);

  useLayoutEffect(() => {
    if (count && opensInGlimt(phoneView)) document.documentElement.dataset.glimtWait = "1";
    // Never a dark screen for long: if Glimt has not come in 8 seconds, the list shows.
    const t = window.setTimeout(stopWaiting, 8000);
    return () => {
      window.clearTimeout(t);
      stopWaiting();
    };
  }, [count, phoneView]);

  // ORDER 1067: the jobs travel only to a visitor who opens Glimt (397 KB of the page before), once a visit.
  useEffect(() => {
    if (!open || jobs) return;
    let gone = false;
    void fetch(jobsUrl)
      .then((r) => (r.ok ? (r.json() as Promise<{ jobs?: GlimtJob[] }>) : null))
      .then((body) => {
        if (gone) return;
        if (body?.jobs?.length) setJobs(body.jobs);
        else {
          stopWaiting();
          setOpen(false);
        }
      })
      .catch(() => {
        if (gone) return;
        stopWaiting();
        setOpen(false);
      });
    return () => {
      gone = true;
    };
  }, [open, jobs, jobsUrl]);
  // ORDER 1067: Glimt is drawn only in the browser, so its photos are asked for at the width this screen
  // draws them (the screen's width, at most 800 px, times its pixel density), not the 900 to 1200 px original.
  const sized = useMemo(() => {
    if (!open || !jobs) return null;
    const width = cardImageWidthFor(Math.min(window.innerWidth, 800) * (window.devicePixelRatio || 1));
    return jobs.map((j) => (j.photo ? { ...j, photo: cardImageAt(j.photo, width) } : j));
  }, [jobs, open]);

  useEffect(() => {
    if (!count) return;
    document.documentElement.dataset.glimt = "1";
    const phone = window.matchMedia(PHONE).matches;
    let chosen: string | null = null;
    try {
      chosen = window.localStorage.getItem(VIEW_KEY);
    } catch {
      chosen = null;
    }
    // After the first paint, so the server's list and the phone's first frame agree.
    // "View open jobs" on the candidate pages arrives with ?view=glimt and opens Glimt at once, on any screen (19.12.2026).
    const asked = new URLSearchParams(window.location.search).get("view") === "glimt";
    const first = asked || (phone && (chosen === "glimt" || (!chosen && phoneView === "glimt"))) ? window.setTimeout(() => setOpen(true), 0) : undefined;
    const onOpen = () => {
      try {
        window.localStorage.setItem(VIEW_KEY, "glimt");
      } catch {
        // Opens for this visit anyway.
      }
      setOpen(true);
    };
    window.addEventListener("am-glimt-open", onOpen);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("am-glimt-open", onOpen);
      delete document.documentElement.dataset.glimt;
    };
  }, [count, phoneView]);

  const shown = open && sized !== null;
  useEffect(() => {
    if (shown) {
      document.documentElement.dataset.glimtOpen = "1";
      stopWaiting();
    }
    else delete document.documentElement.dataset.glimtOpen;
  }, [shown]);

  return (
    <>
      <style>{GATE_CSS}</style>
      {count ? <script dangerouslySetInnerHTML={{ __html: waitScript(phoneView) }} /> : null}
      {shown && sized ? <GlimtFeed jobs={sized} cards={cards} trades={trades} pay={pay} signInHref={signInHref} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
