import type { Metadata } from "next";

import { isWellFormedConfirmToken } from "@/lib/recruiterInviteConfirm";

import { ConfirmRequest, ExpiredNotice } from "./ConfirmRequest";

export const metadata: Metadata = {
  title: { absolute: "Confirm your e-mail | ArbeidMatch" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * The link in the "Request invitation" letter (ORDER 1039). Opening it confirms
 * nothing: mail scanners open every link they see. The request is confirmed
 * when a person presses the button, which POSTs the token to
 * /api/recruiter-network/confirm. Drawn like /unsubscribe.
 */
export default async function RecruiterConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = params.token;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  return (
    <div
      style={{
        minHeight: "70vh",
        background: "#0D1B2A",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 16px",
      }}
    >
      <div style={{ maxWidth: 480, width: "100%", textAlign: "center" }}>
        {isWellFormedConfirmToken(token) ? <ConfirmRequest token={token} /> : <ExpiredNotice />}
      </div>
    </div>
  );
}
