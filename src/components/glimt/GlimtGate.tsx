"use client";

import { useEffect, useState } from "react";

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
html[data-glimt-open="1"],html[data-glimt-open="1"] body{overflow:hidden}
html[data-glimt-open="1"] .ams.sheet-host .scrim{z-index:1100}
html[data-glimt-open="1"] .ams.sheet-host .sheet{z-index:1101}`;

export function GlimtGate({
  jobs,
  phoneView,
  cards,
  trades,
  pay,
  signInHref,
}: {
  jobs: GlimtJob[];
  phoneView: PhoneJobView;
  cards: GlimtCards;
  trades: GlimtTrade[];
  pay: GlimtPayFacts;
  signInHref: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!jobs.length) return;
    document.documentElement.dataset.glimt = "1";
    const phone = window.matchMedia(PHONE).matches;
    let chosen: string | null = null;
    try {
      chosen = window.localStorage.getItem(VIEW_KEY);
    } catch {
      chosen = null;
    }
    // After the first paint, so the server's list and the phone's first frame agree.
    const first = phone && (chosen === "glimt" || (!chosen && phoneView === "glimt")) ? window.setTimeout(() => setOpen(true), 0) : undefined;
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
  }, [jobs.length, phoneView]);

  useEffect(() => {
    if (open) document.documentElement.dataset.glimtOpen = "1";
    else delete document.documentElement.dataset.glimtOpen;
  }, [open]);

  return (
    <>
      <style>{GATE_CSS}</style>
      {open ? <GlimtFeed jobs={jobs} cards={cards} trades={trades} pay={pay} signInHref={signInHref} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
