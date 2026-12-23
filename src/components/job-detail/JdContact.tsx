"use client";

import { useEffect, useRef, useState } from "react";

import { CANDIDATE_PORTAL_REGISTER_URL } from "@/lib/candidatePortal";
import { candidateSignedIn, within } from "@/lib/candidateSession";
import { RECOS_BASE } from "@/components/candidate-login/candidateLoginRules";
import { SITE_PATHS } from "@/components/site/siteNav";
import { CONTACT_PREVIEW_KEY, CONTACT_SUBJECTS, contactFormProblem, contactUsOn, subjectCarriesJob, subjectForPreset, type ContactSubjectKey } from "@/lib/contactUs";
import { usePopupLayer } from "./popup-layer";

/**
 * ORDER 1286: "Contact us" on the job pages, as approved on 23 December 2026
 * (the popup in docs/mockups/job-detail-2026-12-23/index.html, the confirmation
 * and the pause in contact-flow.html).
 *
 * While the switch is on, every "Contact us" on the page (the note under View
 * more, the strip at the foot, the help chat's button) opens this popup instead
 * of the general message sheet. The message goes to RecOS through
 * /api/contact-us. After Send everyone sees the same "We got your message":
 * nothing on the screen says whether the address has a profile.
 */

type Props = { kind: "own" | "market"; about: string | null; refId: string };

type Stage = { at: "form" } | { at: "done" } | { at: "paused"; sent: number };

const X = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

function readPreview(): string | null {
  try {
    const q = new URLSearchParams(window.location.search).get("contact_preview");
    if (q === "1") window.localStorage.setItem(CONTACT_PREVIEW_KEY, "1");
    if (q === "0") window.localStorage.removeItem(CONTACT_PREVIEW_KEY);
    return window.localStorage.getItem(CONTACT_PREVIEW_KEY);
  } catch {
    return null;
  }
}

export function JdContact({ kind, about, refId }: Props) {
  const [open, setOpen] = useState<null | { subject: ContactSubjectKey | "" }>(null);

  useEffect(() => {
    if (!contactUsOn(process.env.NEXT_PUBLIC_CONTACT_US_ON, readPreview())) return;
    // Caught before the site's sheet host sees the press. The button is renamed to a sheet the host does not
    // know, so the general message sheet does not open as well, while the button's own action (the help chat
    // closing) still runs.
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-sheet="message"],[data-sheet="contact-us"]');
      if (!el) return;
      e.preventDefault();
      el.setAttribute("data-sheet", "contact-us");
      const preset = new URLSearchParams((el.getAttribute("data-sheet-set") ?? "").replace(/;/g, "&"));
      setOpen({ subject: subjectForPreset(preset.get("about"), Boolean(el.closest(".jd-helpbar"))) });
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  if (!open) return null;
  return <ContactModal first={open.subject} about={about} refId={refId} kind={kind} close={() => setOpen(null)} />;
}

function ContactModal({ first, about, refId, close }: { first: ContactSubjectKey | ""; about: string | null; refId: string; kind: Props["kind"]; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [subject, setSubject] = useState<ContactSubjectKey | "">(first);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<Stage>({ at: "form" });
  const [signedIn, setSignedIn] = useState(false);
  const renderedAt = useRef(0);
  useEffect(() => {
    renderedAt.current = Date.now();
  }, []);
  usePopupLayer("contact", true, close, ref);

  const showAbout = Boolean(about) && subject !== "" && subjectCarriesJob(subject);

  const send = async () => {
    const problem = contactFormProblem(subject, message, email);
    if (problem) return setError(problem);
    setError("");
    setBusy(true);
    const res = await fetch("/api/contact-us", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, message, email, job: refId, company_website: trap, formRenderedAt: renderedAt.current }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { ok?: boolean; code?: string; sent?: number; error?: string } | null;
    setBusy(false);
    if (res?.ok && body?.ok) {
      setSignedIn(await within(candidateSignedIn(), 2500));
      setStage({ at: "done" });
      return;
    }
    if (res?.status === 429) return setStage({ at: "paused", sent: Number(body?.sent) || 3 });
    setError(body?.error ?? "We could not send your message. Please try again.");
  };

  return (
    <div className="jd-modal">
      <div className="jd-mback" onClick={close} aria-hidden="true" />
      <div ref={ref} className="jd-mcard jd-ct" role="dialog" aria-modal="true" aria-labelledby="jd-ct-h" data-contact-stage={stage.at}>
        <button className="jd-mx" type="button" aria-label="Close" onClick={close}>
          {X}
        </button>
        {stage.at === "done" ? (
          <div role="status">
            <div className="jd-ok" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <h3 id="jd-ct-h">We got your message</h3>
            {showAbout ? (
              <p className="jd-cp">
                About: <b>{about}</b>
              </p>
            ) : null}
            <p className="jd-cmut">If you have a profile with this e-mail, you find our answer there. If not, we answer by e-mail.</p>
            <p className="jd-cmut">With a profile you can apply and see where your application stands.</p>
            <div className="jd-cfoot">
              <button type="button" className="jd-sbtn" onClick={close}>
                Close
              </button>
              {signedIn ? (
                <a className="jd-sbtn gold" href={`${RECOS_BASE}/candidate/notices`}>
                  Open my profile
                </a>
              ) : (
                <a className="jd-sbtn gold" href={CANDIDATE_PORTAL_REGISTER_URL}>
                  Create your profile
                </a>
              )}
            </div>
          </div>
        ) : stage.at === "paused" ? (
          <div>
            <h3 id="jd-ct-h">Contact us</h3>
            <p className="jd-cmut">Pick what fits best. We answer by e-mail.</p>
            <p className="jd-pause" role="alert">
              You sent us {stage.sent} messages in the last hour. Wait a little before you write again.
            </p>
            <div className="jd-cfoot">
              <button type="button" className="jd-sbtn" onClick={close}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <h2 id="jd-ct-h">Contact us</h2>
            <p className="jd-msub">We reply by e-mail.</p>
            <label className="jd-cf">
              <span>Subject</span>
              <span className="jd-selw">
                <select required value={subject} onChange={(e) => setSubject(e.target.value as ContactSubjectKey)} data-autofocus>
                  <option value="" disabled>
                    Choose a subject
                  </option>
                  {CONTACT_SUBJECTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            {showAbout ? (
              <p className="jd-ctx">
                About <b>{about}</b>
              </p>
            ) : null}
            <label className="jd-cf">
              <span>Message</span>
              <textarea rows={4} maxLength={3800} value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>
            <label className="jd-cf">
              <span>E-mail</span>
              <input type="email" placeholder="name@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <div className="jd-hp" aria-hidden="true">
              <label>
                Company website
                <input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
              </label>
            </div>
            <p className="jd-mnote">
              We use your message and e-mail only to reply.{" "}
              <a href={SITE_PATHS.privacy} target="_blank" rel="noopener">
                Privacy
              </a>
            </p>
            {error ? (
              <p className="jd-merr" role="alert">
                {error}
              </p>
            ) : null}
            <div className="jd-cfoot">
              <button className="jd-tbtn" type="button" onClick={close}>
                Cancel
              </button>
              <button className="jd-btn gold" type="submit" disabled={busy}>
                {busy ? "Sending..." : "Send message"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
