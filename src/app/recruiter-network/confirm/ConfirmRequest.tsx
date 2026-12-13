"use client";

import Link from "next/link";
import { useState } from "react";

import { SITE_PATHS } from "@/components/site/siteNav";

const heading = { color: "#ffffff", fontSize: "1.5rem", fontWeight: 700, marginBottom: 12 } as const;
const line = { color: "rgba(255,255,255,0.7)", fontSize: 14, marginBottom: 28 } as const;
const linkStyle = { color: "#C9A84C", fontSize: 14, textDecoration: "none" } as const;

/** The refusal: expired, already used or unknown read the same. */
export function ExpiredNotice() {
  return (
    <>
      <h1 style={heading}>This link has expired.</h1>
      <p style={line}>You can send the request again.</p>
      <p>
        <Link href={SITE_PATHS.network} style={linkStyle}>
          Request invitation
        </Link>
      </p>
    </>
  );
}

export function ConfirmRequest({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "expired" | "error">("idle");

  async function confirm() {
    setState("sending");
    try {
      const res = await fetch("/api/recruiter-network/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (res.ok && data.ok) return setState("done");
      setState(res.status === 410 ? "expired" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <>
        <h1 style={heading}>Thank you.</h1>
        <p style={line}>Your request is with us; we reply by e-mail.</p>
      </>
    );
  }
  if (state === "expired") return <ExpiredNotice />;

  return (
    <>
      <h1 style={heading}>Confirm your e-mail</h1>
      <p style={line}>Press the button to confirm your request to join the ArbeidMatch recruiter network.</p>
      <button
        type="button"
        onClick={() => void confirm()}
        disabled={state === "sending"}
        style={{
          background: "#C9A84C",
          color: "#0D1B2A",
          border: 0,
          borderRadius: 10,
          padding: "12px 28px",
          fontSize: 15,
          fontWeight: 700,
          cursor: "pointer",
          minHeight: 44,
        }}
      >
        {state === "sending" ? "Confirming..." : "Confirm my e-mail"}
      </button>
      {state === "error" ? (
        <p role="alert" style={{ ...line, marginTop: 16, marginBottom: 0 }}>
          Something went wrong. Please try again.
        </p>
      ) : null}
    </>
  );
}
