"use client";

import { useEffect, useRef } from "react";
import { signInHrefs } from "@/lib/cv/save-gate";

const actionButton =
  "flex min-h-[48px] w-full items-center justify-center rounded px-5 py-3 text-center text-[15px] font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D1B2A]";

/**
 * The step before Save and Download when this browser is not signed in
 * (30 November 2026). Two equal buttons lead to the site's sign-in and
 * registration; both come back to the builder, where the draft is waiting in
 * this browser and is saved and downloaded at once.
 */
export function SignInGate({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const hrefs = signInHrefs();

  useEffect(() => {
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0D1B2A]/70 p-0 sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cv-sign-in-title"
        tabIndex={-1}
        className="w-full max-w-md rounded-t-lg bg-white p-5 outline-none sm:rounded-lg sm:p-6"
      >
        <h2 id="cv-sign-in-title" className="text-xl font-bold text-[#0D1B2A]">
          Save your CV to your profile
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[#55616D]">
          Sign in or create your profile to save and download your CV. Your CV waits for you in
          this browser and you come straight back here.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a href={hrefs.signIn} className={`${actionButton} border border-[#C9A84C] bg-[#C9A84C] text-[#0D1B2A] hover:bg-[#B8913A]`}>
            Sign in
          </a>
          <a
            href={hrefs.register}
            className={`${actionButton} border border-[#0D1B2A] bg-white text-[#0D1B2A] hover:bg-[#F5F6F8]`}
          >
            Create my profile
          </a>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 text-[13px] font-semibold text-[#5F6873] underline focus:outline-none focus:ring-2 focus:ring-[#0D1B2A]"
        >
          Keep editing
        </button>
      </div>
    </div>
  );
}
