"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/site/Icon";

import type { OpenedDraft } from "./requestDraft";
import { Group, Hint, InputRow, NavRow } from "./rows";
import { SheetFrame } from "./SheetFrame";

/**
 * Before a request the firm's assistant drafted opens (ORDER 1334): the draft
 * is read for the signed-in firm. Signed out, the firm signs in here with the
 * code of its advert account; a draft that was sent, is too old or belongs to
 * another firm is not found.
 */

const ERRORS: Record<string, string> = {
  wrong_code: "Koden er feil eller utløpt.",
  cooldown: "Vent et minutt før du ber om en ny kode.",
  limit: "For mange forsøk. Prøv igjen senere.",
  private_email: "Bruk firmaets egen e-post, ikke en privat adresse som Gmail eller Outlook.",
  invalid: "Sjekk feltet og prøv igjen.",
  no_firm: "Vi fant ikke noe firma for denne e-posten.",
  mail: "Vi kunne ikke sende koden. Prøv igjen.",
};
const words = (code: string | undefined) => ERRORS[code ?? ""] ?? "Det gikk ikke akkurat nå. Prøv igjen.";

type Phase = "loading" | "email" | "code" | "missing" | "failed";

async function post(url: string, body: unknown): Promise<{ ok?: boolean; error?: string }> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return (await r.json()) as { ok?: boolean; error?: string };
  } catch {
    return { ok: false };
  }
}

export function RequestDraftGate({ open, close, number, onOpened }: { open: boolean; close: () => void; number: string; onOpened: (draft: OpenedDraft) => void }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opened = useRef(onOpened);
  useEffect(() => {
    opened.current = onOpened;
  }, [onOpened]);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/annonse/ai/foresporsel?nr=${encodeURIComponent(number)}`, { cache: "no-store" });
      const body = (await r.json()) as (OpenedDraft & { ok: true }) | { ok: false };
      if (body.ok) opened.current({ number: body.number, content: body.content, company: body.company });
      else setPhase(r.status === 401 ? "email" : r.status === 404 || r.status === 400 ? "missing" : "failed");
    } catch {
      setPhase("failed");
    }
  }, [number]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    await work();
    setBusy(false);
  };
  const sendCode = () =>
    run(async () => {
      const r = await post("/api/annonse/kode", { email: email.trim(), purpose: "login" });
      if (!r.ok) return setError(words(r.error));
      setCode("");
      setPhase("code");
    });
  const signIn = () =>
    run(async () => {
      const r = await post("/api/annonse/logg-inn", { email: email.trim(), code });
      if (!r.ok) return setError(words(r.error));
      setPhase("loading");
      await load();
    });

  const gold = (icon: "check" | "send" | "x", label: string, onClick: () => void, disabled = false): ReactNode => (
    <>
      {error ? (
        <p className="sh-err" role="alert">
          {error}
        </p>
      ) : null}
      <button type="button" className="btn gold" onClick={onClick} disabled={disabled}>
        <Icon name={icon} />
        {label}
      </button>
    </>
  );
  const footer =
    phase === "email"
      ? gold("send", busy ? "Sender ..." : "Send kode", () => void sendCode(), busy || !email.trim())
      : phase === "code"
        ? gold("check", busy ? "Logger inn ..." : "Logg inn", () => void signIn(), busy || code.length !== 6)
        : phase === "failed"
          ? gold("check", "Prøv igjen", () => {
              setPhase("loading");
              void load();
            })
          : gold("x", "Lukk", close);

  return (
    <SheetFrame open={open} lang="no" title={phase === "email" || phase === "code" ? "Logg inn" : "Be om kandidater"} sub={null} onBack={() => {}} onClose={close} footer={footer}>
      {phase === "email" ? (
        <>
          <Hint>Assistenten deres har skrevet et utkast til en forespørsel. Logg inn med firmaets e-post for å lese det.</Hint>
          <Group>
            <InputRow id="am-req-login" icon="mail" label="Jobb-e-post" type="email" inputMode="email" autoComplete="email" maxLength={200} placeholder="navn@bedrift.no" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Group>
        </>
      ) : phase === "code" ? (
        <>
          <Hint>
            Skriv inn koden på 6 siffer vi har sendt til <b>{email.trim().toLowerCase()}</b>.
          </Hint>
          <Group>
            <InputRow id="am-req-login-code" icon="lock" label="Kode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            <NavRow icon="mail" label="Send ny kode" onClick={() => void sendCode()} />
            <NavRow
              icon="back"
              label="Endre e-posten"
              onClick={() => {
                setError(null);
                setPhase("email");
              }}
            />
          </Group>
        </>
      ) : phase === "missing" ? (
        <Hint>Vi finner ikke utkastet. Det kan være sendt eller utløpt, eller høre til et annet firma.</Hint>
      ) : phase === "failed" ? (
        <Hint>Vi kunne ikke hente utkastet akkurat nå.</Hint>
      ) : (
        <Hint>Henter utkastet ...</Hint>
      )}
    </SheetFrame>
  );
}
