"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import {
  DEFAULT_CITIZENSHIP_RULE,
  GATE_CONSENT_TEXT_LEAD,
  GATE_CONSENT_TEXT_VERSION,
  citizenshipAccepted,
  gateSourceFrom,
  isAdult,
  parseCitizenshipRule,
  type GateCitizenship,
  type GateCitizenshipRule,
} from "@/lib/candidateGate";
import { HANDOVER_ACTION, TEXTS, errorText, langFrom, refusalText, safeNext, signInStartHref, type LoginLang } from "./candidateLoginRules";
import { BirthDateSelects } from "./BirthDateSelects";
import styles from "./CandidateLogin.module.css";
import { answerPills, decodeCheck, prescreenForGate } from "@/lib/glimt/rules";
import { askCandidateSignedIn, mayForwardNow, signInForwardHref } from "@/lib/candidateSession";

/**
 * THE CANDIDATE'S SIGN-IN ON THE SITE (ORDER 426, 20 November 2026). His words:
 * "si cum avem noi la admini la logare trebuie sa aiba si candidatii". One
 * screen, drawn like RecOS's staff /login, with three faces:
 *
 *   - sign in: Google and the fingerprint (both started on RecOS, where they
 *     belong), or the e-mail code. The code is asked for and checked through
 *     this site's server (/api/candidate-sign-in), and a proven person's
 *     one-time handover token is posted to RecOS as a top-level form, so the
 *     session opens there and the portal follows: no second screen.
 *   - finish: the gate's letter opens this page with its token; the same code,
 *     then the name, and the profile is made.
 *   - create: the one entry gate (ORDER 396), citizenship under his rule B,
 *     date of birth, e-mail and the one consent, posted to
 *     /api/candidate-join-network; the letter's link comes back here.
 */

type View = "signin" | "create";
type Step = "email" | "code" | "profile" | "gate";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_MS = 2 * 60 * 1000;
const PENDING_KEY = "arbeidmatch.candidateSignIn.pending";
const PENDING_MS = 10 * 60 * 1000;
const PROOF_KEY = "arbeidmatch.candidateSignIn.proof";
const GATE_COOLDOWN_KEY = "arbeidmatch-candidate-request-cooldown";
const GATE_COOLDOWN_MS = 60_000;

function readPending(): { email: string; at: number } | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(PENDING_KEY) ?? "null") as { email?: unknown; at?: unknown } | null;
    if (v && typeof v.email === "string" && typeof v.at === "number" && Date.now() - v.at < PENDING_MS) return { email: v.email, at: v.at };
  } catch {
    /* storage blocked: the page still works from the address */
  }
  return null;
}

function writePending(email: string | null, at = Date.now()) {
  try {
    if (email) window.localStorage.setItem(PENDING_KEY, JSON.stringify({ email, at }));
    else window.localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Posts the handover token to RecOS as a top-level form: the session opens there, never in this site. */
function handOver(token: string, next: string) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = HANDOVER_ACTION;
  for (const [name, value] of [
    ["token", token],
    ["next", next],
  ]) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

async function ask(body: Record<string, unknown>): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch("/api/candidate-sign-in", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return { status: 0, data: {} };
  return { status: res.status, data: ((await res.json().catch(() => ({}))) as Record<string, unknown>) ?? {} };
}

function HexLattice() {
  return (
    <div className={styles.hex} aria-hidden>
      <svg viewBox="0 0 600 600" fill="none">
        <g stroke="currentColor" strokeWidth="0.9">
          <polygon points="300,48 447,133 447,303 300,388 153,303 153,133" />
          <polygon points="300,108 402,167 402,285 300,344 198,285 198,167" />
          <polygon points="300,168 357,201 357,267 300,300 243,267 243,201" />
          <polygon points="80,200 147,239 147,313 80,352 13,313 13,239" />
          <polygon points="520,200 587,239 587,313 520,352 453,313 453,239" />
          <polygon points="300,420 367,459 367,533 300,572 233,533 233,459" />
          <polygon points="120,380 187,419 187,493 120,532 53,493 53,419" opacity="0.65" />
          <polygon points="480,380 547,419 547,493 480,532 413,493 413,419" opacity="0.65" />
        </g>
      </svg>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function CandidateLoginScreen({ initialView }: { initialView: View }) {
  const [params, setParams] = useState<URLSearchParams | null>(null);
  const [lang, setLang] = useState<LoginLang>("en");
  const [view, setView] = useState<View>(initialView);
  const t = TEXTS[lang];

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setParams(p);
    setLang(langFrom(p.get("lang")));
    // Already signed in and on the way to a page of the portal (an advert's apply): no second sign-in
    // (his words, 8 December 2026). RecOS is asked; only its clear yes sends the person on.
    const onward = initialView === "signin" ? signInForwardHref(p) : null;
    if (!onward) return;
    let left = false;
    void askCandidateSignedIn().then((yes) => {
      if (yes && !left && mayForwardNow()) window.location.replace(onward);
    });
    return () => {
      left = true;
    };
  }, [initialView]);

  const get = (k: string) => params?.get(k) ?? "";
  const gate = get("gate");
  const nextPath = safeNext(get("next"));
  const notice = errorText(get("error"), lang);

  return (
    <div className={styles.page}>
      <div className={styles.stars} aria-hidden />
      <HexLattice />
      <section className={styles.section}>
        <aside className={styles.aside}>
          <div>
            {/* ORDER 820, board 6: the company coin, never a typed letter (his rule, 6 December 2026). */}
            <img src="/logo.png" alt="" className={`${styles.mark} ${styles.coin} ${styles.markLarge}`} aria-hidden />
            <p className={styles.brand}>ArbeidMatch</p>
            <p className={styles.tagline}>{t.tagline}</p>
          </div>
        </aside>
        <div className={styles.formSide}>
          <div className={styles.shell}>
            <div className={styles.inner}>
              {view === "create" ? (
                <CreateProfile lang={lang} params={params} onSignIn={() => setView("signin")} />
              ) : (
                <SignIn lang={lang} params={params} gate={gate} nextPath={nextPath} notice={notice} onCreate={() => setView("create")} />
              )}
              <div className={styles.langs} role="group" aria-label="Language">
                {(
                  [
                    ["en", "English"],
                    ["no", "Norsk"],
                  ] as const
                ).map(([code, label]) => (
                  <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)} className={`${styles.lang} ${lang === code ? styles.langOn : ""}`}>
                    {label}
                  </button>
                ))}
              </div>
              <p className={styles.powered}>
                {t.powered} <a href="/">ArbeidMatch</a>
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Head({ title, sub }: { title: string; sub: string }) {
  return (
    <div className={styles.mobileHead}>
      <img src="/logo.png" alt="" className={`${styles.mark} ${styles.coin} ${styles.markSmall}`} aria-hidden />
      <div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.sub}>{sub}</p>
      </div>
    </div>
  );
}

/** A line on the screen, written in whichever language is chosen when it is drawn. */
type Line = ((lang: LoginLang) => string) | null;

const say =
  (code: unknown, n?: number) =>
  (l: LoginLang): string =>
    refusalText(code, l, n);

/** The sign-in's answer, as the screen says it: by its code, never RecOS's own words (ORDER 672, F6). */
function lineFor(data: Record<string, unknown>): Line {
  const seconds = Number(data.retry_after_sec) || 0;
  return say(data.code, data.code === "code_too_many" ? seconds / 60 : seconds || undefined);
}

/**
 * THE ADDRESS ONCE PROVEN STAYS PROVEN FOR THE VISIT (ORDER 672, F1 and F2).
 * The code is spent the moment it is checked; what stands in for it is the
 * ticket RecOS gives back, bound to the address and valid fifteen minutes. It
 * is kept in this tab's session storage, so a reload on the name step, or on
 * the create form after "no profile yet", goes on where it was instead of
 * asking for a code the mailbox no longer holds.
 */
type Proof =
  | { kind: "profile"; email: string; ticket: string; needs: { name: boolean; consent: boolean; birth: boolean }; gateToken: string }
  | { kind: "gate"; email: string; ticket: string; reason: string; source: string };

function ticketAlive(ticket: string, now = Date.now()): boolean {
  const expiresAt = Number(String(ticket).split(".")[0]);
  return Number.isFinite(expiresAt) && expiresAt > now;
}

function readProof(): Proof | null {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(PROOF_KEY) ?? "null") as Proof | null;
    if (v && typeof v.email === "string" && typeof v.ticket === "string" && ticketAlive(v.ticket) && (v.kind === "profile" || v.kind === "gate")) return v;
  } catch {
    /* storage blocked: the visit still works, a reload asks for a code again */
  }
  return null;
}

function writeProof(proof: Proof | null) {
  try {
    if (proof) window.sessionStorage.setItem(PROOF_KEY, JSON.stringify(proof));
    else window.sessionStorage.removeItem(PROOF_KEY);
  } catch {
    /* ignore */
  }
}

function SignIn(props: { lang: LoginLang; params: URLSearchParams | null; gate: string; nextPath: string; notice: string | null; onCreate: () => void }) {
  const { lang, params, gate, nextPath, notice, onCreate } = props;
  const t = TEXTS[lang];
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [askedAt, setAskedAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Line>(null);
  const [ticket, setTicket] = useState("");
  const [needs, setNeeds] = useState({ name: false, consent: false, birth: false });
  const [fullName, setFullName] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [birth, setBirth] = useState("");
  // The token a proven address got straight back from the gate, in place of the letter's (F1).
  const [gateToken, setGateToken] = useState("");
  const [gateProof, setGateProof] = useState<Extract<Proof, { kind: "gate" }> | null>(null);
  // Until when a new code is refused for the pause between two (F2).
  const [codeWaitUntil, setCodeWaitUntil] = useState(0);

  const carried = useMemo(() => ({ get: (k: string) => params?.get(k) ?? null }), [params]);
  const consentSource = params?.get("source") ?? "";
  const invite = params?.get("invite") ?? "";
  const activeGate = gateToken || gate;

  useEffect(() => {
    // A reload in the middle: the proven address goes on where it was (F2) ...
    const proof = readProof();
    if (proof?.kind === "profile") {
      setEmail(proof.email);
      setTicket(proof.ticket);
      setNeeds(proof.needs);
      setGateToken(proof.gateToken);
      setStep("profile");
      return;
    }
    if (proof?.kind === "gate") {
      setEmail(proof.email);
      setGateProof(proof);
      setStep("gate");
      return;
    }
    // ... and back from the mail app, the address and the time the code was asked for are kept for its ten minutes.
    const pending = readPending();
    if (pending) {
      setEmail(pending.email);
      setAskedAt(pending.at);
      setStep("code");
    }
  }, []);

  const resendIn = askedAt ? askedAt + RESEND_MS - now : 0;
  const codeWait = codeWaitUntil > now ? codeWaitUntil - now : 0;
  useEffect(() => {
    if (!((step === "code" && resendIn > 0) || codeWait > 0)) return;
    const id = window.setTimeout(() => setNow(Date.now()), 1000);
    return () => window.clearTimeout(id);
  }, [step, resendIn, codeWait, now]);

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    if (!EMAIL.test(email.trim())) return setMsg(() => (l: LoginLang) => TEXTS[l].badEmail);
    setMsg(null);
    setBusy(true);
    const { status, data } = await ask({ action: "code", email: email.trim(), next: nextPath });
    setBusy(false);
    if (status !== 200) {
      const wait = Number(data.retry_after_sec) || 0;
      if (data.code === "code_too_soon" && wait > 0) {
        // The pause between two codes: say how long is left, and never that a code was just sent (F2).
        setCodeWaitUntil(Date.now() + wait * 1000);
        setNow(Date.now());
        setMsg(null);
        return;
      }
      setMsg(() => (status === 0 ? say("unavailable") : lineFor(data)));
      return;
    }
    const at = Date.now();
    setAskedAt(at);
    setNow(at);
    setCodeWaitUntil(0);
    setCode("");
    setStep("code");
    writePending(email.trim(), at);
  }

  /** One check of the code or the ticket, and whatever RecOS answers next; true when the screen moved on. */
  async function check(body: Record<string, unknown>, onProfile: boolean): Promise<boolean> {
    setMsg(null);
    setBusy(true);
    const { status, data } = await ask({ action: "verify", email: email.trim(), next: nextPath, invite, ...body });
    if (data.gate_needed) {
      writePending(null);
      // The address is proven: the create form opens here, with it, and finishes with this one code (F1).
      if (typeof data.ticket === "string" && data.ticket) {
        const gateUrl = typeof data.gate_url === "string" ? data.gate_url : "";
        const source = gateUrl.startsWith("https://www.arbeidmatch.no/") ? (new URL(gateUrl).searchParams.get("source") ?? "") : "";
        const proof: Extract<Proof, { kind: "gate" }> = { kind: "gate", email: email.trim(), ticket: data.ticket, reason: String(data.gate_reason || "missing"), source };
        writeProof(proof);
        setGateProof(proof);
        setBusy(false);
        setStep("gate");
        return true;
      }
      if (typeof data.gate_url === "string" && data.gate_url.startsWith("https://www.arbeidmatch.no/")) {
        window.location.assign(data.gate_url);
        return true;
      }
    }
    if (status === 200 && typeof data.handover === "string") {
      writePending(null);
      writeProof(null);
      handOver(data.handover, safeNext(typeof data.redirect === "string" ? data.redirect : "") || nextPath);
      return true;
    }
    setBusy(false);
    if (status === 200 && data.profile_needed && typeof data.ticket === "string") {
      writePending(null);
      const nextNeeds = { name: Boolean(data.needs_name), consent: Boolean(data.needs_consent), birth: Boolean(data.needs_birth_date) };
      setTicket(data.ticket);
      setNeeds(nextNeeds);
      writeProof({ kind: "profile", email: email.trim(), ticket: data.ticket, needs: nextNeeds, gateToken: typeof body.gate === "string" ? body.gate : "" });
      if (onProfile) setMsg(() => (l: LoginLang) => (data.needs_name ? TEXTS[l].needName : data.needs_birth_date ? TEXTS[l].needBirth : TEXTS[l].needConsent));
      setStep("profile");
      return true;
    }
    setMsg(() => (status === 0 ? say("unavailable") : lineFor(data)));
    if (data.under_age || (onProfile && status === 401)) {
      writePending(null);
      writeProof(null);
      setTicket("");
      setStep("email");
      return true;
    }
    return false;
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    const onProfile = step === "profile";
    if (onProfile) {
      if (needs.name && fullName.trim().length < 2) return setMsg(() => (l: LoginLang) => TEXTS[l].needName);
      if (needs.birth && !isAdult(birth)) return setMsg(() => (l: LoginLang) => (birth ? TEXTS[l].underAge : TEXTS[l].needBirth));
      if (needs.consent && !accepted) return setMsg(() => (l: LoginLang) => TEXTS[l].needConsent);
    }
    // Only the person's own tick on this screen (ORDER 395): consent=1 in the address
    // bar records nothing, since a shared link could carry it for somebody who never ticked.
    const consentNow = onProfile && needs.consent && accepted;
    await check(
      {
        ...(onProfile ? { ticket, full_name: fullName.trim() } : { code: code.trim() }),
        ...(activeGate ? { gate: activeGate } : {}),
        ...(consentNow ? { consent: true, consent_source: consentSource || "registration" } : {}),
        ...(onProfile && needs.birth ? { birth_date: birth } : {}),
      },
      onProfile,
    );
  }

  /** The gate handed a proven address its token: on to the name, with the same proof. */
  async function continueWith(token: string): Promise<boolean> {
    if (!gateProof) return false;
    setGateToken(token);
    return check({ ticket: gateProof.ticket, gate: token }, false);
  }

  function otherEmail() {
    writePending(null);
    writeProof(null);
    setGateProof(null);
    setGateToken("");
    setTicket("");
    setStep("email");
    setCode("");
    setMsg(null);
  }

  if (step === "gate" && gateProof) {
    // A refusal of the last step is said above the form, which stays usable (audit of ORDER 672).
    return (
      <>
        {msg ? (
          <div className={styles.error} role="alert">
            {msg(lang)}
          </div>
        ) : null}
        <CreateProfile lang={lang} params={params} onSignIn={otherEmail} proven={gateProof} renewGate={gate} onProven={continueWith} />
      </>
    );
  }

  const shown = codeWait > 0 && step === "email" ? say("code_too_soon", codeWait / 1000)(lang) : msg ? msg(lang) : step === "email" ? notice : null;

  return (
    <>
      <Head title={activeGate ? t.finishTitle : t.welcome} sub={activeGate ? t.finishSub : t.welcomeSub} />

      {step === "email" && !gate ? (
        <>
          <a className={styles.oauth} href={signInStartHref("passkey", carried)}>
            {t.passkey}
          </a>
          <a className={styles.oauth} href={signInStartHref("google", carried)}>
            <GoogleIcon />
            {t.google}
          </a>
          <div className={styles.divider}>
            <span />
            <span>{t.or}</span>
            <span />
          </div>
        </>
      ) : null}

      {shown ? (
        <div className={styles.error} role="alert">
          {shown}
        </div>
      ) : null}

      {step === "email" ? (
        <form className={styles.form} onSubmit={requestCode} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="cl-email">
              {t.email}
            </label>
            <input id="cl-email" className={styles.input} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <button type="submit" className={styles.primary} disabled={busy || codeWait > 0}>
            {busy ? t.sending : codeWait > 0 ? t.newCodeIn(clock(codeWait)) : t.sendCode}
          </button>
        </form>
      ) : null}

      {step === "code" ? (
        <form className={styles.form} onSubmit={verify} noValidate>
          <p className={styles.notice} role="status">
            {t.codeSent(email.trim())}
          </p>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="cl-code">
              {t.codeLabel}
            </label>
            <input
              id="cl-code"
              className={`${styles.input} ${styles.code}`}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
            />
          </div>
          <button type="submit" className={styles.primary} disabled={busy || code.length !== 6}>
            {busy ? t.signingIn : t.signIn}
          </button>
          <div className={styles.row}>
            <button type="button" className={styles.link} onClick={otherEmail}>
              {t.otherEmail}
            </button>
            <button type="button" className={styles.link} disabled={busy || resendIn > 0 || codeWait > 0} onClick={() => void requestCode()}>
              {resendIn > 0 || codeWait > 0 ? t.newCodeIn(clock(Math.max(resendIn, codeWait))) : t.newCode}
            </button>
          </div>
        </form>
      ) : null}

      {step === "profile" ? (
        <form className={styles.form} onSubmit={verify} noValidate>
          {needs.name ? (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="cl-name">
                {t.fullName}
              </label>
              <input id="cl-name" className={styles.input} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
          ) : null}
          {needs.birth ? (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="cl-birth">
                {t.birth}
              </label>
              <BirthDateSelects id="cl-birth" lang={lang} className={styles.birth} selectClassName={styles.input} value={birth} onChange={setBirth} />
            </div>
          ) : null}
          {needs.consent ? (
            <label className={styles.consent}>
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span>
                {t.consent}{" "}
                <a href="/privacy" target="_blank" rel="noopener">
                  {t.privacy}
                </a>{" "}
                {t.and}{" "}
                <a href="/terms" target="_blank" rel="noopener">
                  {t.terms}
                </a>
                .
              </span>
            </label>
          ) : null}
          <button type="submit" className={styles.primary} disabled={busy}>
            {busy ? t.signingIn : t.continue}
          </button>
        </form>
      ) : null}

      {step === "email" && !gate ? (
        <div className={styles.row}>
          <span className={styles.hint}>{t.newHere}</span>
          <button type="button" className={styles.link} onClick={onCreate}>
            {t.createProfile}
          </button>
        </div>
      ) : null}
    </>
  );
}

/**
 * The create face, also drawn inside a market job's Check if I fit window
 * (ORDER 514, board 7): `embedded` drops the page heading, and the job rides
 * in `params` as the source, so the request is saved with the profile.
 *
 * `proven` (ORDER 672, F1): the sign-in has just proven the address with a
 * code and RecOS has no profile for it. The form says why it is shown, keeps
 * the address, and sends the proof along; the gate's token comes straight
 * back and `onProven` finishes the profile with it. A link that expired or
 * was used offers one button that makes a new one for the same address.
 */
export function CreateProfile({
  lang,
  params,
  onSignIn,
  embedded = false,
  proven = null,
  renewGate = "",
  onProven,
}: {
  lang: LoginLang;
  params: URLSearchParams | null;
  onSignIn: () => void;
  embedded?: boolean;
  proven?: { email: string; ticket: string; reason: string; source?: string } | null;
  renewGate?: string;
  /** Resolves true when the page moved on; false leaves the form usable again. */
  onProven?: (token: string) => boolean | Promise<boolean>;
}) {
  const t = TEXTS[lang];
  const [rule, setRule] = useState<GateCitizenshipRule>(DEFAULT_CITIZENSHIP_RULE);
  const [citizenship, setCitizenship] = useState<GateCitizenship>("eu_eea");
  const [birth, setBirth] = useState("");
  const [email, setEmail] = useState(proven?.email ?? "");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<Line>(null);
  const [remaining, setRemaining] = useState(0);
  // An expired or used link is offered a new one first; the questions show if it cannot be renewed.
  const renewable = Boolean(proven && renewGate && (proven.reason === "expired" || proven.reason === "used"));
  const [askQuestions, setAskQuestions] = useState(!renewable);

  useEffect(() => {
    // Which citizenship answers RecOS takes today; his rule B until it says otherwise.
    void fetch("/api/candidate-join-network")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { citizenship_rule?: unknown } | null) => setRule(parseCitizenshipRule(j?.citizenship_rule)))
      .catch(() => undefined);
    const refresh = () => {
      const until = Number(window.localStorage.getItem(GATE_COOLDOWN_KEY) || 0);
      setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    };
    refresh();
    const timer = window.setInterval(refresh, 500);
    return () => window.clearInterval(timer);
  }, []);

  const refused = !citizenshipAccepted(citizenship, rule);
  const options: readonly { value: GateCitizenship; label: string }[] =
    rule === "eu_eea_or_work_permit"
      ? [
          { value: "eu_eea", label: t.euEea },
          { value: "work_permit", label: t.workPermit },
          { value: "other", label: t.neither },
        ]
      : [
          { value: "eu_eea", label: t.euEea },
          { value: "other", label: t.neither },
        ];

  const next = safeNext(params?.get("next"));
  const fromParams = gateSourceFrom(params ?? new URLSearchParams());
  const source = fromParams === "site" && proven?.source ? gateSourceFrom(new URLSearchParams({ source: proven.source })) : fromParams;
  // ORDER 820: the five answers of the Glimt check ride on the address beside the source (?check=); shown, then sent with the request.
  const check = decodeCheck(params?.get("check"));

  function cooldown(seconds: number) {
    window.localStorage.setItem(GATE_COOLDOWN_KEY, String(Date.now() + seconds * 1000));
    setRemaining(seconds);
  }

  /** What the create route answered; true when the page moved on. */
  async function settle(res: Response | null): Promise<boolean> {
    const data = ((await res?.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
    if (res?.ok && data.proven === true && typeof data.gate === "string" && onProven) {
      return (await onProven(data.gate)) === true;
    }
    if (!res || !res.ok) {
      if (data.code === "gate_not_renewable") setAskQuestions(true);
      if ((data.code === "too_soon" || data.code === "too_many_requests") && Number(data.retry_after_sec) > 0) cooldown(Math.min(3600, Number(data.retry_after_sec)));
      setError(() => (res ? lineFor(data) : say("gate_unavailable")));
      return false;
    }
    cooldown(GATE_COOLDOWN_MS / 1000);
    setSent(true);
    return false;
  }

  async function renew() {
    if (!proven || remaining > 0) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/candidate-join-network", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "renew", email: proven.email, gate: renewGate, ticket: proven.ticket, next, lang }),
    }).catch(() => null);
    const moved = await settle(res);
    if (!moved) setBusy(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (remaining > 0 || refused) return;
    if (!birth) return setError(() => (l: LoginLang) => TEXTS[l].needBirth);
    if (!isAdult(birth)) return setError(() => (l: LoginLang) => TEXTS[l].underAge);
    if (!EMAIL.test(email.trim())) return setError(() => (l: LoginLang) => TEXTS[l].badEmail);
    if (!consent) return setError(() => (l: LoginLang) => TEXTS[l].needConsent);
    setBusy(true);
    setError(null);
    const res = await fetch("/api/candidate-join-network", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim(),
        citizenship,
        date_of_birth: birth,
        consent: true,
        consent_text_version: GATE_CONSENT_TEXT_VERSION,
        source,
        website,
        ...(proven ? { ticket: proven.ticket } : {}),
        ...(next ? { next } : {}),
        ...(check ? { prescreen: prescreenForGate(check) } : {}),
        lang,
      }),
    }).catch(() => null);
    const moved = await settle(res);
    if (!moved) setBusy(false);
  }

  const errorLine = error ? error(lang) : "";

  return (
    <div className={embedded ? styles.embed : styles.contents}>
      {embedded ? null : <Head title={t.createTitle} sub={t.createSub} />}
      {proven ? (
        <p className={styles.notice} role="status">
          {refusalText(`gate_${proven.reason}`, lang)}
        </p>
      ) : null}
      {!askQuestions ? (
        <div className={styles.form}>
          {sent ? (
            <p className={styles.notice} role="status">
              {t.checkMail}
            </p>
          ) : null}
          {errorLine ? (
            <div className={styles.error} role="alert">
              {errorLine}
            </div>
          ) : null}
          <button type="button" className={styles.primary} disabled={busy || remaining > 0} onClick={() => void renew()}>
            {busy ? t.sending : remaining > 0 ? t.again(remaining) : t.renewLink}
          </button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          {check ? (
            <div className={styles.fromCheck} aria-label="From your check">
              <span className={styles.fromCheckHead}>FROM YOUR CHECK</span>
              <div className={styles.fromCheckPills}>
                {answerPills(check).map((p) => (
                  <span key={p}>{p}</span>
                ))}
              </div>
              <span className={styles.fromCheckNote}>Saved to your profile when you create it.</span>
            </div>
          ) : null}
          <fieldset className={styles.field} style={{ border: 0, margin: 0, padding: 0 }}>
            <legend className={styles.label} style={{ marginBottom: "0.5rem" }}>
              {t.citizenshipQ}
            </legend>
            <div className={styles.choices}>
              {options.map((o) => (
                <label key={o.value} className={`${styles.choice} ${citizenship === o.value ? styles.choiceOn : ""}`}>
                  <input type="radio" name="cl-citizenship" value={o.value} checked={citizenship === o.value} onChange={() => setCitizenship(o.value)} />
                  {o.label}
                </label>
              ))}
            </div>
          </fieldset>
          {refused ? (
            <p className={styles.notice} role="status">
              {t.refused}
            </p>
          ) : (
            <>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cl-gate-birth">
                  {t.birth}
                </label>
                <BirthDateSelects id="cl-gate-birth" lang={lang} className={styles.birth} selectClassName={styles.input} value={birth} onChange={setBirth} />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cl-gate-email">
                  {t.email}
                </label>
                <input
                  id="cl-gate-email"
                  className={styles.input}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  readOnly={Boolean(proven)}
                  aria-describedby={proven ? "cl-gate-email-proven" : undefined}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {proven ? (
                  <span id="cl-gate-email-proven" className={styles.hint}>
                    {t.yourEmail(proven.email)}
                  </span>
                ) : null}
              </div>
              <label className={styles.consent}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-label={t.gateConsentLabel} />
                {/* The consent RecOS records is this English text, by its version; it is shown as recorded in either language. */}
                <span>
                  {GATE_CONSENT_TEXT_LEAD}{" "}
                  <a href="/privacy" target="_blank" rel="noopener">
                    privacy notice
                  </a>
                  .
                </span>
              </label>
              <p className={styles.hint}>{t.adult}</p>
              <div className={styles.hp} aria-hidden="true">
                <label>
                  Website
                  <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </label>
              </div>
              {sent ? (
                <p className={styles.notice} role="status">
                  {t.checkMail}
                </p>
              ) : null}
              {errorLine ? (
                <div className={styles.error} role="alert">
                  {errorLine}
                </div>
              ) : null}
              <button type="submit" className={styles.primary} disabled={busy || remaining > 0}>
                {busy ? t.sending : remaining > 0 ? t.again(remaining) : t.createButton}
              </button>
            </>
          )}
        </form>
      )}
      <div className={styles.row}>
        <span className={styles.hint}>{t.haveProfile}</span>
        <button type="button" className={styles.link} onClick={onSignIn}>
          {t.signIn}
        </button>
      </div>
    </div>
  );
}
