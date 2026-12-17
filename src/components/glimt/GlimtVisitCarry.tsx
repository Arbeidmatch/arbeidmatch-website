"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { candidateSignedIn } from "@/lib/candidateSession";
import { CARRY_FAILED_TEXT, carryVisitSaves, readVisitSaves, VISIT_MOVED_EVENT } from "@/lib/glimt/visit-saves";

/**
 * ORDER 959: where the jobs saved in Glimt for this visit move into the profile.
 *
 * Signing in or creating a profile ends on RecOS; the person comes back to this
 * site in the same tab, and on every page of the visit this asks, only when the
 * tab holds own jobs saved for the visit, whether the browser is now signed in
 * as a candidate. Then the jobs are written once through RecOS's saved-job route
 * with his own session (carryVisitSaves). A failure keeps the set for the next
 * page; the second one is said to the person and logged, never kept silent.
 */
export function GlimtVisitCarry() {
  const pathname = usePathname();
  const running = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (running.current || !readVisitSaves().own.length) return;
    running.current = true;
    // An open Glimt is told, so the moved jobs show as saved on the profile and a press takes them off there.
    const onMoved = (saved: string[]) => window.dispatchEvent(new CustomEvent(VISIT_MOVED_EVENT, { detail: saved }));
    void carryVisitSaves({ signedIn: () => candidateSignedIn(), onMoved })
      .then((r) => {
        if (r === "failed") setFailed(true);
      })
      .finally(() => {
        running.current = false;
      });
  }, [pathname]);

  if (!failed) return null;
  return (
    <div role="alert" style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 2000, width: "max-content", maxWidth: "calc(100% - 32px)", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, padding: "12px 12px 12px 18px", borderRadius: 16, background: "#fff", color: "#0D1B2A", fontSize: 14.5, fontWeight: 700, lineHeight: 1.4, boxShadow: "0 16px 40px rgba(0,0,0,.35)" }}>
      <span>{CARRY_FAILED_TEXT}</span>
      <button type="button" aria-label="Close" onClick={() => setFailed(false)} style={{ flex: "none", width: 32, height: 32, border: 0, borderRadius: "50%", background: "#F1F3F5", color: "#0D1B2A", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>
        &times;
      </button>
    </div>
  );
}
