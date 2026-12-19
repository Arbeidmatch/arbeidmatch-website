"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";

import { forgetListExit, jobPathOf, listExitFor, rememberListExit } from "@/lib/jobs/list-return";

/**
 * ORDER 1023: the list notes which job a press leaves it for, so the job page's
 * crumb can take the candidate back to the list exactly as it was left.
 */
export function ListExitMemory() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!a || a.getAttribute("target") === "_blank") return;
      const job = jobPathOf(a.getAttribute("href") ?? "", window.location.origin);
      if (!job) return;
      rememberListExit(window.sessionStorage, job, window.location.pathname + window.location.search);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}

/**
 * The Back crumb of a job page. Opened from the list in this visit it goes back
 * one step in the browser's history, which is the list as the candidate left it
 * (filters, sort, view, page, place on the page); opened any other way it is the
 * plain link to the whole list.
 */
export function JobBackLink({ href, className, children, "aria-label": label }: { href: string; className?: string; children: ReactNode; "aria-label"?: string }) {
  return (
    <Link
      className={className}
      href={href}
      aria-label={label}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (!listExitFor(window.sessionStorage, window.location.pathname.replace(/\/$/, ""))) return;
        e.preventDefault();
        forgetListExit(window.sessionStorage);
        window.history.back();
      }}
    >
      {children}
    </Link>
  );
}
