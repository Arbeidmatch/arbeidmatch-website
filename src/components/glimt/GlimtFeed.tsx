"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { ApplyGateButton } from "@/components/jobs/ApplyGateButton";
import { JobShareButton } from "@/components/jobs/JobEngagement";
import { Dialog, RecommendButton, ShareLinks } from "@/components/jobs/MarketJobClient";
import { LANGUAGE_LABELS } from "@/lib/job-advert-languages";
import { loadGlimtAdvert } from "@/lib/glimt/advert-action";
import { countryName, groupNb, payInEuro, POSTER_TONES, type GlimtAdvert, type GlimtJob, type GlimtPayFacts, type GlimtPublicAdvert } from "@/lib/glimt/feed";
import { loadGlimtMarketAdvert } from "@/lib/glimt/market-action";
import type { GlimtMarketAdvert } from "@/lib/glimt/market-advert";
import { MARKET_TEXTS } from "@/lib/market-jobs/i18n";
import type { MarketEventKind } from "@/lib/market-jobs/types";
import {
  FIT_TAG_TEXT,
  answerPills,
  encodeCheck,
  fitTag,
  mightFit,
  placeCards,
  saveAnswers,
  type GlimtAnswers,
  type GlimtCards,
  type GlimtTrade,
  type Slot,
  type Years,
  type WorkLanguage,
} from "@/lib/glimt/rules";

/**
 * GLIMT, THE JOBS AS A FULL-SCREEN PHONE FEED (ORDER 820, board 1 and board 2
 * of the approved mockup of 6 December 2026, docs/mockups/glimt-2026-12-06 in
 * the RecOS repository; Main.dc.html and Job.dc.html are the reference).
 *
 * One job per screen; the person swipes up for the next one, it never moves on
 * by itself. A Glimt card (the prescreening, Good to know) holds the feed for
 * five seconds with the count shown, the first time it comes up in a visit;
 * then the person swipes on. Story pages turn every six seconds and stop on the
 * last. Views, hearts and shares go to the same counters the desktop list
 * shows; Save is the candidate's saved-job record, so a visitor gets the
 * sign-in sheet; Apply is the job page's own apply.
 *
 * HIS REPORT, 8 December 2026: "butonul de apply nu duce direct unde trebuie ci
 * baga iar in job". Apply was a link to the job page, where Apply had to be
 * pressed a second time. It now opens the job page's own apply window here, in
 * one press: the same button, the same two doors, the same counts.
 */

const HEART = "M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2 0 3.6 1.1 4.4 2.6h2C13.8 6.1 15.4 5 17.4 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21z";
const PIN = "M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z";
const BUILDING = "M4 21V5l8-2v18M12 8h8v13M8 8h.01M8 12h.01M8 16h.01M16 12h.01M16 16h.01M2 21h20";
const CHEVRON = "M6 9l6 6 6-6";
const FACT_ICON = "M6 3h9l4 4v14H6zM9 12h7M9 16h5";
const HOUSE = "M3 11l9-7 9 7v10H3zM9 21v-6h6v6";

const REG = "https://www.arbeidmatch.no/candidate-register";
const LOGIN = "https://www.arbeidmatch.no/candidate-login";

/**
 * Apply on a job in the feed and on its details screen: the job page's apply
 * window (ApplyGateButton), with the doors the job page builds (stilling/[slug])
 * and the five-tap check carried to the registration when it was done.
 */
function GlimtApply({ job, check, tall = false }: { job: GlimtJob; check: string | null; tall?: boolean }) {
  const cls = `gl-btn gl-gold${tall ? " gl-tall" : ""}`;
  if (!job.slug) {
    return (
      <a href={`${job.href}#apply`} className={cls}>
        Apply
      </a>
    );
  }
  const next = `/candidate/apply/${job.slug}`;
  const source = `job:${job.slug}`;
  const loginHref = `${LOGIN}?${new URLSearchParams({ next, consent: "1", source }).toString()}`;
  const registerHref = `/candidate-register?${new URLSearchParams({ source, next, ...(check ? { check } : {}) }).toString()}`;
  return <ApplyGateButton loginHref={loginHref} registerHref={registerHref} slug={job.slug} jobTitle={job.title} label="Apply" className={`gl-unset ${cls}`} />;
}

/** The mockup's motion and the shared pieces of the feed (Main.dc.html helmet). */
/** A phone taps and swipes, a computer clicks and scrolls: one of the two wordings is shown. */
const W = ({ ph, pc }: { ph: string; pc: string }) => (
  <>
    <span className="gl-ph">{ph}</span>
    <span className="gl-pc">{pc}</span>
  </>
);

const GLIMT_CSS = `
/* His reports, 8 December 2026: on a computer the phone feed was first stretched over the whole
   screen ("butoanele cat tot ecranul"), then shown as one phone-wide column ("nu mi place cum se vede,
   asa strans"). Until the computer layout he approved that day is built (frozen on
   mockups/glimt-desktop-2026-12-08, ORDER 857), a wide window uses its width: the picture on the left,
   the facts and the two buttons on the right, the counters at the edge, and every sheet a window in
   the middle. Buttons keep one size and are never as wide as the screen. */
.glimt .gl-pc{display:none}
@media (min-width:761px){
.glimt .gl-pc{display:inline}
.glimt .gl-ph{display:none}
.glimt .gl-head{left:50% !important;right:auto !important;width:min(1560px,calc(100% - 208px));transform:translateX(-50%);padding-left:0 !important;padding-right:0 !important}
.glimt .gl-body{display:grid !important;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-rows:1fr auto auto 1fr auto;column-gap:clamp(28px,5vw,72px);left:50% !important;right:auto !important;width:min(1560px,calc(100% - 208px));transform:translateX(-50%)}
.glimt .gl-photo{grid-column:1;grid-row:1 / 5;align-self:center;height:min(74vh,860px) !important;--gl-ph:min(74vh,860px) !important}
.glimt .gl-info{grid-column:2;grid-row:2;padding:0 !important}
.glimt .gl-gap{display:none}
.glimt .gl-acts{grid-column:2;grid-row:3;padding:28px 0 0 !important;gap:12px !important}
.glimt .gl-foot{grid-column:1 / -1;grid-row:5}
.glimt .gl-foot svg{transform:rotate(180deg)}
.glimt .gl-title{font-size:clamp(30px,3vw,56px) !important}
.glimt .gl-pay{font-size:clamp(24px,1.6vw,32px) !important}
.glimt .gl-btn{flex:none !important;width:auto !important;min-width:160px !important;height:44px !important;padding:0 24px !important;align-self:center !important;margin-left:0;margin-right:0}
.glimt .gl-acts .gl-btn{align-self:auto !important}
.glimt .gl-rail{right:max(30px,calc(50% - 850px)) !important;top:50%;bottom:auto !important;transform:translateY(-50%)}
.glimt .gl-pad{padding-left:calc(50% - 300px) !important;padding-right:calc(50% - 300px) !important}
.glimt .gl-fx{left:calc(50% - 300px) !important;right:calc(50% - 300px) !important}
.glimt .gl-fxl{left:calc(50% - 300px) !important;top:112px !important}
.glimt .gl-fxbar{top:96px !important}
.glimt .gl-sheet{left:50% !important;right:auto !important;top:50%;bottom:auto !important;width:480px;max-height:calc(100% - 24px) !important;border-radius:28px !important;transform:translate(-50%,-50%);animation:glIn .25s ease-out both !important}
.glimt .gl-dscrim{display:block !important}
.glimt .gl-details{left:50% !important;right:auto !important;top:24px !important;bottom:24px !important;width:600px;max-width:calc(100% - 48px);transform:translateX(-50%);border-radius:24px;box-shadow:0 30px 80px rgba(0,0,0,.5)}
.glimt .gl-dscroll{display:flex;flex-direction:column;overflow:hidden !important}
.glimt .gl-dhead{height:240px !important}
.glimt .gl-dbody{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:20px 24px 24px !important}
.glimt .gl-dtitle{right:18px !important}
.glimt .gl-drail{flex-direction:row !important;align-items:flex-start !important;top:16px !important;right:16px !important}
.glimt .gl-dbar{position:static !important;flex:none;display:flex;justify-content:flex-end;padding:14px 24px !important;background:#F4F2EE !important;box-shadow:0 -1px 0 rgba(13,27,42,.1)}
}
/* ORDER 858, his words of 8 December 2026: "vezi ca nu este ce am aprobat pe mobil". A job on a phone
   as boards PhoneOwn and PhoneRecruit draw it (mockups/glimt-desktop-2026-12-08): the picture a
   rounded card 20 px from each side, covering it; the round buttons 46 px beside its lower edge;
   the lines in the board's sizes; Apply and Details 160 x 44 side by side, never to the edges.
   Phone only: a computer keeps the rules above. A video job has no phone board and keeps its layout. */
@media (max-width:760px){
.glimt .gl-photo:not(.gl-vid){padding:0 20px;box-sizing:border-box}
.glimt .gl-glow{display:none}
.glimt .gl-pic{width:100% !important;height:100% !important}
.glimt .gl-img{width:100% !important;height:100% !important;max-width:none !important;max-height:none !important;object-fit:cover;border-radius:22px;filter:none !important}
.glimt .gl-info{padding:14px 78px 0 20px !important}
.glimt .gl-txt{gap:3px !important}
.glimt .gl-cat{letter-spacing:.12em !important}
.glimt .gl-pay{font-size:20px !important}
.glimt .gl-eur{font-size:13px !important}
.glimt .gl-lines{margin-top:10px !important;gap:7px !important}
.glimt .gl-line{gap:10px !important;padding:0 !important}
.glimt .gl-line>span{font-size:15px !important;font-weight:700 !important;color:#DDE5EE}
.glimt .gl-line .gl-emp{font-weight:800;color:#fff}
.glimt .gl-txt .gl-finder{order:1;margin-top:10px !important}
.glimt .gl-txt .gl-facts{order:2}
.glimt .gl-acts{gap:12px !important;padding:0 20px !important}
.glimt .gl-acts .gl-btn{flex:none;width:160px;height:44px;border-radius:14px;font-size:15px}
.glimt .gl-foot{height:var(--gl-fh,110px) !important;align-items:flex-start !important;padding-top:var(--gl-fp,34px);box-sizing:border-box}
.glimt .gl-rail[data-card]{right:20px !important;bottom:auto !important;top:var(--gl-rt) !important;gap:7px !important}
.glimt .gl-rb{width:46px !important;height:46px !important;background:rgba(5,11,18,.6) !important;box-shadow:inset 0 0 0 1.5px rgba(226,196,114,.6) !important}
.glimt .gl-rl{text-shadow:0 1px 3px #000}
}
@keyframes glIn{0%{opacity:0;transform:translate(-50%,-47%)}100%{opacity:1;transform:translate(-50%,-50%)}}
.glimt .gl-feed::-webkit-scrollbar{display:none}
.glimt .gl-slide{position:relative;height:100%;flex:none;box-sizing:border-box;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden}
.glimt .gl-unset{all:unset;cursor:pointer;box-sizing:border-box}
.glimt .gl-btn{flex:1;height:50px;border-radius:16px;font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center;text-decoration:none;cursor:pointer;border:0;box-sizing:border-box}
.glimt .gl-tall{height:54px;width:100%}
.glimt .gl-gold{background:linear-gradient(180deg,#D8B95C,#C9A84C);color:#0D1B2A}
.glimt .gl-white{background:#fff;color:#0D1B2A}
.glimt .gl-navy{background:#0D1B2A;color:#fff}
.glimt .gl-ghost{background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.35);color:#fff;font-weight:700}
.glimt .gl-glass{background:rgba(13,27,42,.45);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff}
.glimt .gl-railbtn{display:flex;flex-direction:column;align-items:center;gap:2px;transition:transform .15s;color:#fff}
.glimt .gl-railbtn:active{transform:scale(.92)}
.glimt .gl-peek{display:flex;align-items:center;gap:12px;padding:8px;border-radius:16px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
.glimt .gl-opt{all:unset;cursor:pointer;box-sizing:border-box;flex:none;min-height:52px;padding:0 16px;border-radius:14px;background:#fff;box-shadow:0 0 0 1px rgba(13,27,42,.1);font-size:16px;font-weight:700;display:flex;align-items:center}
.glimt .gl-input{all:unset;box-sizing:border-box;height:46px;padding:0 14px;border-radius:12px;background:#fff;box-shadow:0 0 0 1px rgba(13,27,42,.12);font-size:16px}
.glimt .gl-qprow{flex:none;height:50px;padding:0 14px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:700;box-shadow:0 0 0 1px rgba(13,27,42,.06)}
.glimt .gl-pill{height:26px;padding:0 10px;border-radius:999px;background:#EEF1F4;font-size:12px;font-weight:700;display:flex;align-items:center}
.glimt .gl-card{background:#fff;border-radius:18px;padding:4px 16px;box-shadow:0 0 0 1px rgba(13,27,42,.06)}
.glimt .gl-row{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid #EEF1F4;font-size:15px}
.glimt .gl-row:last-child{border-bottom:0}
.glimt .gl-h3{margin:0 0 8px;font-size:18px;font-weight:800}
.glimt .gl-dround{all:unset;cursor:pointer;width:44px;min-height:44px;border-radius:22px;background:rgba(13,27,42,.6);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px 0;color:#fff}
.glimt .gl-dround small{font-size:11px;font-weight:700}
.glimt .gl-sheet{animation:glUp .35s cubic-bezier(.2,.8,.2,1) both;scrollbar-width:none}
.glimt .gl-sheet::-webkit-scrollbar{display:none}
.glimt .gl-dscrim{display:none}
.glimt .gl-dscroll,.glimt .gl-dbody{scrollbar-width:none;overscroll-behavior:contain}
.glimt .gl-dscroll::-webkit-scrollbar,.glimt .gl-dbody::-webkit-scrollbar{display:none}
@keyframes glKen{0%{transform:scale(1.04)}100%{transform:scale(1.16) translate3d(-3%,-2%,0)}}
@keyframes glUp{0%{opacity:0;transform:translateY(18px)}100%{opacity:1;transform:translateY(0)}}
@keyframes glBar{0%{width:0}100%{width:100%}}
@keyframes glNudge{0%,100%{transform:translateY(0);opacity:.55}50%{transform:translateY(-7px);opacity:1}}
@keyframes glBurst{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}25%{opacity:1;transform:translate(-50%,-50%) scale(1.15)}60%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-70%) scale(1.05)}}
@keyframes glPop{0%{transform:scale(1)}40%{transform:scale(1.28)}100%{transform:scale(1)}}
@keyframes glFact{0%{opacity:0;transform:translateY(14px)}100%{opacity:1;transform:none}}
.glimt .gl-media{animation:glKen 14s ease-in-out infinite alternate}
.glimt .gl-txt>*{animation:glUp .7s cubic-bezier(.2,.8,.2,1) both}
.glimt .gl-on svg{animation:glPop .35s ease-out}
.glimt .gl-nudge{animation:glNudge 1.8s ease-in-out infinite}
.glimt .gl-story{animation:glBar 6s linear both}
.glimt .gl-fact{animation:glFact .5s cubic-bezier(.2,.8,.2,1) both}
.glimt .gl-we{transform-origin:left center;animation:glWeGlow 2.4s ease-in-out infinite}
.glimt .gl-we i{position:absolute;top:0;bottom:0;left:-60%;width:45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);transform:skewX(-18deg);animation:glWeSweep 2.4s ease-in-out infinite}
@keyframes glWeSweep{0%,55%{left:-60%}100%{left:130%}}
@keyframes glWeGlow{0%,100%{box-shadow:0 0 0 2px rgba(13,27,42,.85),0 0 10px rgba(226,196,114,.45);transform:scale(1)}55%{box-shadow:0 0 0 2px rgba(13,27,42,.85),0 0 30px rgba(246,231,174,.95);transform:scale(1.05)}}
@media (prefers-reduced-motion: reduce){.glimt *{animation:none!important}.glimt .gl-we i{display:none}}
`;
const LAST_VISIT_KEY = "am.glimt.lastVisit";

type Props = {
  jobs: GlimtJob[];
  cards: GlimtCards;
  trades: GlimtTrade[];
  pay: GlimtPayFacts;
  /** Where the candidate signs in (RecOS), for the save sheet. */
  signInHref: string;
  onClose: () => void;
};

function Svg({ d, size = 18, stroke = "#E2C472", width = 2, fill = "none", style }: { d: string; size?: number; stroke?: string; width?: number; fill?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" style={{ flex: "none", width: size, height: size, fill, stroke, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round", ...style }}>
      <path d={d} />
    </svg>
  );
}

/** The photo's own colour: the average of a 12x12 copy, a little brighter (as in the mockup). */
function tintOf(img: HTMLImageElement): string | null {
  try {
    const c = document.createElement("canvas");
    c.width = 12;
    c.height = 12;
    const x = c.getContext("2d");
    if (!x) return null;
    x.drawImage(img, 0, 0, 12, 12);
    const d = x.getImageData(0, 0, 12, 12).data;
    let R = 0,
      G = 0,
      B = 0;
    for (let k = 0; k < d.length; k += 4) {
      R += d[k];
      G += d[k + 1];
      B += d[k + 2];
    }
    const n = d.length / 4;
    const lift = (v: number) => Math.min(255, Math.round((v / n) * 1.35));
    return `rgb(${lift(R)},${lift(G)},${lift(B)})`;
  } catch {
    return null;
  }
}

function engagement(id: string, action: "view" | "like" | "unlike"): Promise<boolean> {
  return fetch(`/api/public/job-engagement/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
    keepalive: true,
  })
    .then((r) => r.ok)
    .catch(() => false);
}

/**
 * ORDER 860, DO 7: a public advert's view, heart, keep and share go where its market job page sends
 * them (this site's /api/market-jobs/<id>/event, which adds the anonymous visitor id and the secret).
 */
function marketEvent(id: string, kind: Extract<MarketEventKind, "view" | "interested" | "keep" | "send" | "check_source">): Promise<boolean> {
  return fetch(`/api/market-jobs/${encodeURIComponent(id)}/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind }),
    keepalive: true,
  })
    .then((r) => r.ok)
    .catch(() => false);
}

/** "Public advert" on a market advert's poster (board PhonePublic): discreet, never our sign or logo. */
export function PublicSign() {
  return (
    <span data-sign="public-advert" style={{ position: "absolute", left: 12, top: 12, zIndex: 2, height: 28, padding: "0 12px", borderRadius: 999, display: "flex", alignItems: "center", background: "rgba(13,27,42,.82)", color: "#fff", fontSize: 13, fontWeight: 700, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.18)" }}>
      Public advert
    </span>
  );
}

const STRIPES = "repeating-linear-gradient(135deg, rgba(255,255,255,.05) 0 1px, transparent 1px 22px)";

/**
 * The poster a public advert has in place of a photo (board PhonePublic): drawn from its own words,
 * the trade in large letters and the place under it, on its category's colour. No person, no logo.
 */
function Poster({ advert, radius = 22, small = false }: { advert: GlimtPublicAdvert; radius?: number; small?: boolean }) {
  const tone = POSTER_TONES[advert.tone];
  const long = advert.trade.length > 12;
  return (
    <div className="gl-poster" style={{ position: "relative", width: "100%", height: "100%", borderRadius: radius, overflow: "hidden", background: `radial-gradient(90% 70% at 80% 18%, ${tone.glow} 0%, ${tone.ground} 70%), ${tone.ground}`, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.14)" }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: STRIPES }} />
      {small ? null : (
        <div style={{ position: "absolute", left: 24, right: 20, bottom: "14%", display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: long ? 40 : 56, lineHeight: 1, fontWeight: 800, letterSpacing: "-.03em", color: "#fff", overflowWrap: "anywhere" }}>{advert.trade}</span>
          {advert.place ? <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: ".12em", textTransform: "uppercase", color: "rgba(255,255,255,.72)" }}>{advert.place}</span> : null}
        </div>
      )}
    </div>
  );
}

/** A job's small picture in the lists inside Glimt: the photo, or the poster's colours for a public advert. */
function Thumb({ job, size }: { job: GlimtJob; size: number }) {
  if (job.advert) {
    return (
      <span aria-hidden="true" style={{ flex: "none", width: size, height: size }}>
        <Poster advert={job.advert} radius={Math.round(size / 4.4)} small />
      </span>
    );
  }
  return <img src={job.photo} alt="" style={{ flex: "none", width: size, height: size, borderRadius: Math.round(size / 4.4), objectFit: "cover" }} />;
}

/** The public adverts already read in this visit, by id: Recommend me and Details read each once. */
const MARKET_ADVERTS = new Map<string, GlimtMarketAdvert | "missing">();

/**
 * Recommend me on a public advert (DO 5): the market job page's own button (RecommendButton), so one
 * press does here what it does there: Check if I fit when the advert has questions, else the
 * registration with the job named; the five answers of the Glimt check go with it when given. The
 * advert's questions are read when it comes on screen; a press made before they arrive is kept and
 * carried out when they do.
 */
function GlimtRecommend({ id, advert, check, className }: { id: string; advert: GlimtMarketAdvert | "missing" | undefined; check: string | null; className: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const pressed = useRef(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!pressed.current || advert === undefined) return;
    pressed.current = false;
    box.current?.querySelector("button")?.click();
  }, [advert]);
  if (advert === undefined) {
    return (
      <button type="button" className={className} aria-busy={waiting} onClick={() => ((pressed.current = true), setWaiting(true))}>
        Recommend me
      </button>
    );
  }
  return (
    <span ref={box} className="ams" style={{ display: "contents" }}>
      <RecommendButton id={id} fit={advert === "missing" ? [] : advert.fit} check={check} className={className} label="Recommend me" />
    </span>
  );
}

/** Share on a public advert: the market job page's four places, counted as its Send (once a visit). */
function GlimtMarketShare({ job, className, trigger, onCounted }: { job: GlimtJob; className: string; trigger: ReactNode; onCounted?: () => void }) {
  const [open, setOpen] = useState(false);
  const sent = useRef(false);
  const t = MARKET_TEXTS.en;
  const id = job.advert?.id ?? job.id;
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t.send}>
        {trigger}
      </button>
      <span className="ams" style={{ display: "contents" }}>
        <Dialog open={open} onClose={() => setOpen(false)} title={t.sendTitle}>
          <p>{t.sendLead}</p>
          <ShareLinks
            lang="en"
            id={id}
            title={job.title}
            onShare={() => {
              if (sent.current) return;
              sent.current = true;
              void marketEvent(id, "send").then((ok) => ok && onCounted?.());
            }}
          />
          <div className="mj-dlg-a">
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
              {t.close}
            </button>
          </div>
        </Dialog>
      </span>
    </>
  );
}

/** Good to know: the facts every newcomer needs, each with its source written out (mockup FACTS). */
function factPages(trade: string, pay: GlimtPayFacts, tradeKey: string | null) {
  const t = tradeKey ? pay.trades[tradeKey] : undefined;
  const pages: Array<{ eyebrow: string; title: string; icon: string; lines: string[]; source: string }> = [];
  // The statistics per trade, only when the pay check holds a verified figure for this trade.
  if (t?.month) {
    pages.push({
      eyebrow: `WHAT ${t.label.toUpperCase()}S EARN`,
      title: `The middle pay: ${groupNb(t.month.median)} NOK a month`,
      icon: "M4 19h16M7 16V9M12 16V5M17 16v-4",
      lines: [
        "That is the middle: half earn more, half earn less.",
        `Half of them earn between ${groupNb(t.month.low)} and ${groupNb(t.month.high)} NOK a month.`,
        "Full time, before tax, without overtime.",
      ],
      source: `Statistics Norway (SSB), table 11418, monthly earnings ${t.month.year}, full-time employees, occupation ${t.label.toLowerCase()}s`,
    });
  }
  pages.push(
    {
      eyebrow: "ON THE SITE",
      title: "Work clothes and safety shoes are on the employer",
      icon: "M8 3l-5 4 3 3 2-1v12h8V9l2 1 3-3-5-4a4 4 0 01-8 0z",
      lines: ["On building sites, the employer provides the work clothes and the safety footwear."],
      source: "Regulation on general application of the collective agreement for building sites, FOR-2026-10-22-2234, section 6, in force 6 November 2026",
    },
    {
      eyebrow: "HOURS",
      title: "A normal week: 37.5 hours, and shifts are possible",
      icon: "M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z",
      lines: [
        "On building sites, the normal week is 37.5 hours, usually 7.5 a day from Monday to Friday.",
        "Other schedules are possible. With a written agreement where a collective agreement applies, days of up to 12.5 hours and weeks of up to 48, evened out over at most a year: 12-hour shifts fit in.",
        "Overtime is paid at least 40 % extra, at most 10 hours a week and 200 a year.",
        "Always at least 11 hours off between two working days.",
      ],
      source:
        "Collective agreement for the building trades (Fellesoverenskomsten for byggfag) 2026-2028, section 6-1; Working Environment Act (arbeidsmiljøloven), LOV-2005-06-17-62, sections 10-5, 10-6 and 10-8",
    },
    {
      eyebrow: "AWAY FROM HOME",
      title: "Nights away? The journey is paid",
      icon: HOUSE,
      lines: ["When the job needs nights away from home, the employer pays the journey at the start and at the end.", "As a rule, board and lodging too."],
      source: "Regulation on general application of the collective agreement for building sites, FOR-2026-10-22-2234, section 5, in force 6 November 2026",
    },
    {
      eyebrow: "YOUR CERTIFICATE",
      title: "A certificate from home counts once it is approved",
      icon: FACT_ICON,
      lines: ["Skilled pay is for a trade certificate. One from abroad counts when it is approved in Norway."],
      source: "Regulation on general application of the collective agreement for building sites, FOR-2026-10-22-2234, section 4, in force 6 November 2026",
    },
  );
  if (pay.tax) {
    pages.push({
      eyebrow: "TAX",
      title: `A flat ${Math.round(pay.tax.rate * 100)} % tax for many who come to work`,
      icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3",
      lines: [
        `If you come to Norway to work for a while, you can usually pay a flat ${Math.round(pay.tax.rate * 100)} % tax (PAYE), with no deductions.`,
        `It applies to pay up to ${groupNb(pay.tax.ceiling)} NOK a year.`,
      ],
      source: `Norwegian Tax Administration (Skatteetaten), PAYE tax scheme, ${pay.tax.year}`,
    });
  }
  return { trade, pages, legal: t ?? null };
}

const YEARS_OPTS: Array<{ label: string; v: Years }> = [
  { label: "Less than 1", v: "lt1" },
  { label: "1 to 3", v: "1to3" },
  { label: "More than 3", v: "gt3" },
];
const LANG_OPTS: Array<{ label: string; v: WorkLanguage }> = [
  { label: "English", v: "english" },
  { label: "Norwegian", v: "norwegian" },
  { label: "Both", v: "both" },
  { label: "Neither yet", v: "neither" },
];

type Quiz = { step: number; list?: boolean; search?: string; trade?: string; family?: string | null; years?: Years; here?: boolean; dnr?: boolean };

/**
 * The sign on a job's picture (ORDER 852), as drawn on the approved phone boards
 * PhoneOwn and PhoneRecruit: "We employ" is gold and animated where ArbeidMatch is
 * the employer, "We recruit" is gold on dark and still where the client employs,
 * and a job whose employer is not known carries nothing. The two words are fixed
 * English texts in every language of the feed.
 */
export function EngagementSign({ engagement }: { engagement: GlimtJob["engagement"] }) {
  if (engagement === "staffing") {
    return (
      <span className="gl-we" data-sign="we-employ" style={{ position: "absolute", left: 12, top: 12, zIndex: 2, height: 36, padding: "0 16px 0 12px", borderRadius: 999, display: "flex", alignItems: "center", gap: 6, overflow: "hidden", background: "linear-gradient(120deg, #F6E7AE 0%, #E2C472 38%, #C9A84C 100%)", color: "#0D1B2A", fontSize: 14, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", boxShadow: "0 0 0 2px rgba(13,27,42,.85), 0 0 22px rgba(226,196,114,.7)" }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" style={{ flex: "none", width: 16, height: 16, fill: "#0D1B2A" }}><path d="M12 2l2.6 6.9L22 9.6l-5.6 4.7L18.2 22 12 17.9 5.8 22l1.8-7.7L2 9.6l7.4-.7z" /></svg>
        We employ
        <i aria-hidden="true" />
      </span>
    );
  }
  if (engagement === "recruitment") {
    return (
      <span data-sign="we-recruit" style={{ position: "absolute", left: 12, top: 12, zIndex: 2, height: 32, padding: "0 14px", borderRadius: 999, display: "flex", alignItems: "center", background: "rgba(13,27,42,.88)", color: "#F1DC9A", fontSize: 13, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", boxShadow: "inset 0 0 0 1.5px #E2C472" }}>
        We recruit
      </span>
    );
  }
  return null;
}

export function GlimtFeed({ jobs, cards, trades, pay, signInHref, onClose }: Props) {
  const feedRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [likeDelta, setLikeDelta] = useState<Record<string, number>>({});
  const [shareDelta, setShareDelta] = useState<Record<string, number>>({});
  const [seen, setSeen] = useState<Record<string, true>>({});
  const [tint, setTint] = useState<Record<string, string>>({});
  const [burst, setBurst] = useState<string | null>(null);
  const [askSave, setAskSave] = useState(false);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [fitAns, setFitAns] = useState<GlimtAnswers | null>(null);
  const [fitOnly, setFitOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filter, setFilter] = useState<{ city: string | null; role: string | null; industry: string | null }>({ city: null, role: null, industry: null });
  const [qp, setQp] = useState<"city" | "role" | "industry" | null>(null);
  const [qpSearch, setQpSearch] = useState("");
  const [lock, setLock] = useState(0);
  const [done, setDone] = useState<Record<string, true>>({});
  const [page, setPage] = useState(0);
  const [count, setCount] = useState<number | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [details, setDetails] = useState<GlimtJob | null>(null);
  // ORDER 860: the public adverts read in this visit (questions, facts, text) and the ones kept with Save.
  const [adverts, setAdverts] = useState<Record<string, GlimtMarketAdvert | "missing">>(() => Object.fromEntries(MARKET_ADVERTS));
  const [kept, setKept] = useState<Record<string, true>>({});
  const hearted = useRef<Record<string, true>>({});
  // NEW: jobs posted since this phone's last visit (the feed is drawn in the browser only, after the gate opens).
  const [lastVisit] = useState<number | null>(() => {
    try {
      const prev = Number(window.localStorage.getItem(LAST_VISIT_KEY));
      return Number.isFinite(prev) && prev > 0 ? prev : null;
    } catch {
      return null;
    }
  });
  const [cardsSeen, setCardsSeen] = useState(0);
  const [height, setHeight] = useState(844);
  const [width, setWidth] = useState(390);

  // This visit's start is kept for the next one.
  useEffect(() => {
    try {
      window.localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
    } catch {
      // Without storage every job is simply not marked New.
    }
  }, []);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    // His report, 8 December 2026: "ca sa vad un job tre sa dau scroll de 2 ori in sus". The slides
    // were given a height in pixels measured once; a phone browser changes the feed's height when its
    // address bar hides or shows, without a window resize, so a slide no longer filled the screen and
    // one swipe stopped between two jobs. A slide is now the feed's own height in CSS (gl-slide), and
    // this figure, used only for what is drawn inside a slide, follows the feed's box.
    const measure = () => (setHeight(el.clientHeight || 844), setWidth(el.clientWidth || 390));
    measure();
    window.addEventListener("resize", measure);
    const watch = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    watch?.observe(el);
    return () => {
      window.removeEventListener("resize", measure);
      watch?.disconnect();
    };
  }, []);

  const shown = useMemo(
    () =>
      jobs.filter(
        (j) =>
          (!filter.city || j.city === filter.city) &&
          (!filter.role || j.title === filter.role) &&
          (!filter.industry || j.industry === filter.industry) &&
          (!fitOnly || !fitAns || (j.fit != null && mightFit(fitAns, j.fit))),
      ),
    [jobs, filter, fitOnly, fitAns],
  );
  const slots: Slot[] = useMemo(() => placeCards(shown.length, cards, true), [shown.length, cards]);
  const slotKey = (s: Slot, i: number) => (s.kind === "job" ? `j-${shown[s.index]?.id}` : `${s.kind}-${i}`);

  // Step 7: one beacon when the visit ends, never during it.
  const visit = useRef({ jobs: 0, cards: 0, stop: 0 });
  useEffect(() => {
    visit.current = { jobs: Object.keys(seen).length, cards: cardsSeen, stop: slots.slice(0, index + 1).filter((s) => s.kind === "job").length };
  }, [seen, cardsSeen, slots, index]);
  useEffect(() => {
    const send = () => {
      const v = visit.current;
      if (!v.jobs) return;
      const body = JSON.stringify({ kind: "glimt_visit", jobs_seen: v.jobs, cards_seen: v.cards, stop_index: v.stop });
      try {
        if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
          void fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
        }
      } catch {
        // A count that cannot be sent is lost; the visitor sees nothing of it.
      }
      visit.current = { jobs: 0, cards: 0, stop: 0 };
    };
    const onHide = () => document.visibilityState === "hidden" && send();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", send);
    return () => {
      send();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", send);
    };
  }, []);

  const timers = useRef<{ lock?: number; page?: number; count?: number }>({});
  const clearTimers = () => {
    window.clearInterval(timers.current.lock);
    window.clearInterval(timers.current.page);
    window.clearInterval(timers.current.count);
  };
  useEffect(() => clearTimers, []);

  const factsFor = useCallback(
    (afterJob: number) => {
      const j = shown[afterJob];
      return factPages(j?.fit?.trade_label ?? "worker", pay, j?.fit?.trade_key ?? null);
    },
    [shown, pay],
  );

  /** A card holds the feed for five seconds, the first time only; the person then swipes on himself. */
  const arrive = (i: number) => {
    clearTimers();
    const s = slots[i];
    if (!s || s.kind === "job") {
      setLock(0);
      return;
    }
    const key = slotKey(s, i);
    if (done[key]) return;
    setCardsSeen((n) => n + 1);
    setLock(5);
    if (s.kind === "facts") {
      setPage(0);
      const legal = factsFor(s.afterJob).legal?.legalCert ?? null;
      if (legal != null) {
        let k = 0;
        setCount(0);
        timers.current.count = window.setInterval(() => {
          k += 1;
          const t = Math.min(1, k / 24);
          setCount(legal * (1 - Math.pow(1 - t, 3)));
          if (t >= 1) window.clearInterval(timers.current.count);
        }, 40);
      }
      const len = factsFor(s.afterJob).pages.length + (legal != null ? 1 : 0);
      timers.current.page = window.setInterval(() => {
        setPage((p) => {
          if (p >= len - 1) {
            window.clearInterval(timers.current.page);
            return p;
          }
          return p + 1;
        });
      }, 6000);
    }
    let left = 5;
    timers.current.lock = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(timers.current.lock);
        setLock(0);
        setDone((d) => ({ ...d, [key]: true }));
        return;
      }
      setLock(left);
    }, 1000);
  };

  const onScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const i = Math.round(el.scrollTop / (el.clientHeight || height || 1));
    if (i === index) return;
    const prev = slots[index];
    if (prev?.kind === "job") {
      const j = shown[prev.index];
      if (j) setSeen((s) => ({ ...s, [j.id]: true }));
    }
    setIndex(i);
    arrive(i);
  };

  // A job brought on screen counts one view (the route counts once per visitor per job per day).
  const counted = useRef<Record<string, true>>({});
  const [viewed, setViewed] = useState<Record<string, true>>({});
  useEffect(() => {
    const s = slots[index];
    if (s?.kind !== "job") return;
    const j = shown[s.index];
    if (!j || counted.current[j.id]) return;
    counted.current[j.id] = true;
    // A public advert's view is the one its market job page counts (DO 7).
    void (j.advert ? marketEvent(j.advert.id, "view") : engagement(j.id, "view")).then((ok) => ok && setViewed((v) => ({ ...v, [j.id]: true })));
  }, [index, slots, shown]);

  const loading = useRef<Record<string, true>>({});
  // ORDER 860: a public advert's own record (Check if I fit, key facts, text) is read when it comes on
  // screen or is next, once a visit; the feed itself stays as light as the list it is made from.
  useEffect(() => {
    const near = [index - 1, index, index + 1]
      .map((i) => slots[i])
      .map((s) => (s?.kind === "job" ? shown[s.index] : undefined))
      .filter((j): j is GlimtJob => Boolean(j?.advert));
    for (const j of near) {
      const id = j.advert!.id;
      if (MARKET_ADVERTS.has(id) || loading.current[id]) continue;
      loading.current[id] = true;
      loadGlimtMarketAdvert(id)
        .then((a) => a ?? ("missing" as const))
        .catch(() => "missing" as const)
        .then((a) => {
          MARKET_ADVERTS.set(id, a);
          setAdverts((m) => ({ ...m, [id]: a }));
        });
    }
  }, [index, slots, shown]);

  /** Save on a public advert is its market page's Keep: no account is needed for it. */
  const keepAdvert = (j: GlimtJob) => {
    if (!j.advert || kept[j.id]) return;
    navigator.vibrate?.(12);
    setKept((k) => ({ ...k, [j.id]: true }));
    void marketEvent(j.advert.id, "keep").then((ok) => {
      if (!ok) setKept(({ [j.id]: _gone, ...rest }) => (void _gone, rest));
    });
  };

  const toTop = (smooth = false) => feedRef.current?.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });

  const toggleLike = (j: GlimtJob, on?: boolean) => {
    const next = on ?? !liked[j.id];
    if (next === Boolean(liked[j.id])) return;
    navigator.vibrate?.(12);
    setLiked((l) => ({ ...l, [j.id]: next }));
    setLikeDelta((d) => ({ ...d, [j.id]: (d[j.id] ?? 0) + (next ? 1 : -1) }));
    if (j.advert) {
      // A public advert's heart is its market page's Interested, which RecOS counts once a day and
      // has no taking back: the first heart of the visit is sent, taking it back changes this screen only.
      if (!next || hearted.current[j.id]) return;
      hearted.current[j.id] = true;
      void marketEvent(j.advert.id, "interested");
      return;
    }
    void engagement(j.id, next ? "like" : "unlike").then((ok) => {
      if (ok) return;
      setLiked((l) => ({ ...l, [j.id]: !next }));
      setLikeDelta((d) => ({ ...d, [j.id]: (d[j.id] ?? 0) + (next ? -1 : 1) }));
    });
  };

  const touch = useRef<{ x: number; y: number; edge: boolean } | null>(null);
  const side = (dx: number) => {
    const s = slots[index];
    if (s?.kind !== "job") return;
    const j = shown[s.index];
    if (!j) return;
    if (dx < 0) setDetails(j);
    else if (j.advert) keepAdvert(j);
    else {
      navigator.vibrate?.(12);
      setAskSave(true);
    }
  };

  const cur = (() => {
    const s = slots[index];
    return s?.kind === "job" ? shown[s.index] : null;
  })();
  const jobsUpTo = slots.slice(0, index + 1).filter((s) => s.kind === "job").length;
  const filtered = Boolean(filter.city || filter.role || filter.industry || fitOnly);
  const filterCount = [filter.city, filter.role, filter.industry, fitOnly].filter(Boolean).length;
  const contentTop = filtered ? 108 : 74;
  const endIndex = slots.length;
  // ORDER 858, board PhoneOwn at 390 x 844: a square picture card as wide as the screen less 20 px a
  // side (lower on a short phone), the round buttons rising from 34 px above its lower edge, never down
  // onto Apply, and the hint about 110 px from the bottom. Used on a phone only (the CSS above).
  const footH = Math.max(80, Math.min(110, Math.round(height * 0.13)));
  const cardH = Math.max(200, Math.min(width - 40, height - 494 - (contentTop - 74)));
  const railTop = Math.min(contentTop + cardH - 34, height - footH - 44 - 12 - 273);

  // ---------------------------------------------------------------- quiz
  const jobTrades = useMemo(() => {
    const seenLabel = new Set<string>();
    const out: GlimtTrade[] = [];
    for (const j of jobs) {
      const label = (j.fit?.trade_label ?? j.advert?.trade)?.trim();
      if (!label || seenLabel.has(label.toLowerCase())) continue;
      seenLabel.add(label.toLowerCase());
      out.push({ label, family: j.fit?.trade_family ?? null });
    }
    return out;
  }, [jobs]);

  const finishQuiz = (q: Quiz, language: WorkLanguage) => {
    const a: GlimtAnswers = { trade: q.trade ?? "", family: q.family ?? null, years: q.years ?? "lt1", in_norway: Boolean(q.here), d_number: Boolean(q.dnr), language };
    saveAnswers(a);
    setFitAns(a);
    setQuiz({ ...q, step: 5 });
  };
  const result = useMemo(() => {
    if (!quiz || quiz.step !== 5 || !fitAns) return null;
    // ORDER 860, DO 6: a public advert whose trade or language cannot be read gets no verdict at all.
    const rows = jobs.map((j) => ({ j, tag: j.fit ? fitTag(fitAns, j.fit) : j.advert ? null : ("other_trade" as const) }));
    const n = rows.filter((r) => r.tag === "fits").length;
    const hasTrade = rows.some((r) => r.tag !== null && r.tag !== "other_trade");
    return { rows, n, hasTrade };
  }, [quiz, fitAns, jobs]);

  const QS = ["What is your trade?", "How many years have you worked in it?", "Are you in Norway now?", "Do you have a D-number?", "Which language can you work in?"];

  // ---------------------------------------------------------------- render pieces
  const ring = cur ? (tint[cur.id] ?? (cur.advert ? POSTER_TONES[cur.advert.tone].glow : "#9A8A74")) : "#9A8A74";
  const railBtn = (child: ReactNode, label: string | number, extra: CSSProperties = {}) => (
    <>
      <span className="gl-rb" style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(255,255,255,.14)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `inset 0 0 0 1.5px ${ring}`, transition: "box-shadow .8s", ...extra }}>{child}</span>
      <span className="gl-rl" style={{ fontSize: 12, fontWeight: 700 }}>{label}</span>
    </>
  );

  const sheet = (onClose: () => void, label: string, children: ReactNode, z = 6) => (
    <>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, zIndex: z - 1, background: "rgba(5,11,18,.5)" }} />
      <div role="dialog" aria-label={label} className="gl-sheet" style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: z, padding: "12px 18px 26px", borderRadius: "28px 28px 0 0", background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", gap: 12, maxHeight: "88%", overflowY: "auto" }}>
        <div aria-hidden="true" style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 5, background: "#CFD5DC" }} />
        {children}
      </div>
    </>
  );

  const optBtn = (label: string, onClick: () => void, key?: string) => (
    <button key={key ?? label} type="button" onClick={onClick} className="gl-opt">
      {label}
    </button>
  );

  const lockLine = (unlockedText: ReactNode, lockedPrefix = "") =>
    lock > 0 ? <span style={{ fontSize: 12, fontWeight: 700, color: "#DDE5EE" }}>{`${lockedPrefix}Next job in ${lock} s`}</span> : <span className="gl-nudge" style={{ fontSize: 12, color: "#DDE5EE", display: "inline-flex", alignItems: "center", gap: 8 }}>{unlockedText}</span>;

  const jobSection = (j: GlimtJob, si: number) => {
    const isNew = lastVisit != null && j.posted != null && Date.parse(j.posted) > lastVisit;
    const local = payInEuro(j.hourly, pay);
    const next = shown[(slots[si] as { index: number }).index + 1];
    const t = tint[j.id] ?? "#9A8A74";
    return (
      <section key={`j-${j.id}`} className="gl-slide">
        {j.video ? (
          <video src={j.video} muted playsInline loop autoPlay={si === index} preload={Math.abs(si - index) <= 2 ? "metadata" : "none"} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        ) : j.advert ? (
          // A public advert has no photo: the screen takes its poster's colour (board PhonePublic).
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: `radial-gradient(120% 60% at 70% 20%, ${POSTER_TONES[j.advert.tone].glow} 0%, ${POSTER_TONES[j.advert.tone].ground} 55%, #050B12 100%)`, opacity: 0.75 }} />
        ) : Math.abs(si - index) <= 2 ? (
          <img src={j.photo} alt="" style={{ position: "absolute", left: -80, top: -80, width: "calc(100% + 160px)", height: "calc(100% + 160px)", objectFit: "cover", filter: "blur(34px) brightness(.55) saturate(1.35)" }} />
        ) : null}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,11,18,.35) 0%, rgba(5,11,18,.15) 40%, rgba(5,11,18,.85) 100%)" }} />
        <div className="gl-body" style={{ position: "absolute", left: 0, right: 0, top: contentTop, bottom: 0, display: "flex", flexDirection: "column", transition: "top .3s" }}>
          {j.video ? (
            <div className="gl-photo gl-vid" style={{ flex: 1, position: "relative" }} onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))}>
              {j.engagement === "staffing" ? <div aria-hidden="true" style={{ position: "absolute", inset: "0 18px", borderRadius: 22, boxShadow: "inset 0 0 0 2px #E2C472", pointerEvents: "none" }} /> : null}
              <EngagementSign engagement={j.engagement} />
            </div>
          ) : j.advert ? (
            <div onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))} className="gl-photo gl-pub" style={{ position: "relative", flex: "0 1 auto", minHeight: 180, width: "100%", height: cardH, ["--gl-ph" as string]: `${cardH}px` }}>
              <div style={{ position: "relative", width: "100%", height: "100%" }}>
                <Poster advert={j.advert} />
                <PublicSign />
              </div>
              {burst === j.id ? <Svg d={HEART} size={110} stroke="none" fill="#fff" style={{ position: "absolute", left: "50%", top: "50%", animation: "glBurst .8s ease-out both" }} /> : null}
            </div>
          ) : (
            <div onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))} className="gl-photo" style={{ position: "relative", flex: "0 1 auto", minHeight: 180, width: "100%", height: cardH, ["--gl-ph" as string]: `${cardH}px` }}>
              <div aria-hidden="true" className="gl-glow" style={{ position: "absolute", left: "50%", top: "50%", width: 330, height: 300, margin: "-150px 0 0 -165px", borderRadius: "50%", background: t, filter: "blur(64px)", opacity: 0.7, transition: "background .8s" }} />
              {Math.abs(si - index) <= 2 ? (
                <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {/* The sign and the frame sit on the picture itself, so the picture is drawn at its own size inside the box. */}
                  <span className="gl-pic" style={{ position: "relative", display: "block", maxWidth: "100%", lineHeight: 0 }}>
                    <img
                      src={j.photo}
                      alt={j.title}
                      className="gl-img"

                      onLoad={(e) => {
                        if (tint[j.id]) return;
                        const c = tintOf(e.currentTarget);
                        if (c) setTint((m) => ({ ...m, [j.id]: c }));
                      }}
                      style={{ width: "auto", height: "auto", maxWidth: "100%", maxHeight: "var(--gl-ph)", display: "block", position: "relative", filter: "drop-shadow(0 18px 40px rgba(0,0,0,.45))", ...(j.engagement === "staffing" ? { borderRadius: 22, outline: "2px solid #E2C472", outlineOffset: -2 } : null) }}
                    />
                    <EngagementSign engagement={j.engagement} />
                  </span>
                </div>
              ) : null}
              {burst === j.id ? <Svg d={HEART} size={110} stroke="none" fill="#fff" style={{ position: "absolute", left: "50%", top: "50%", animation: "glBurst .8s ease-out both" }} /> : null}
            </div>
          )}
          <div className="gl-info" style={{ flex: "none", display: "flex", gap: 10, padding: "14px 70px 0 18px" }}>
            <div className="gl-txt" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button type="button" onClick={() => setQp("industry")} aria-label="Choose another category" className="gl-unset gl-cat" style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>
                  {j.industry}
                  <Svg d={CHEVRON} size={12} width={3} />
                </button>
                {isNew ? <span style={{ height: 18, padding: "0 7px", borderRadius: 999, background: "#5FD39A", color: "#0D1B2A", fontSize: 10, fontWeight: 800, letterSpacing: ".08em", display: "flex", alignItems: "center" }}>NEW</span> : null}
              </div>
              <button type="button" onClick={() => setQp("role")} aria-label="Choose another role" className="gl-unset" style={{ textAlign: "left" }}>
                <h2 className="gl-title" style={{ margin: 0, fontSize: 24, lineHeight: 1.14, fontWeight: 800, letterSpacing: "-.02em" }}>
                  {j.title}
                  <span style={{ display: "inline-flex", verticalAlign: "middle", marginLeft: 6, width: 22, height: 22, borderRadius: "50%", background: "rgba(226,196,114,.18)", alignItems: "center", justifyContent: "center" }}>
                    <Svg d={CHEVRON} size={14} width={2.8} />
                  </span>
                </h2>
              </button>
              <p className="gl-pay" style={{ margin: "2px 0 0", fontSize: 19, fontWeight: 800, color: "#E2C472" }}>{j.pay}</p>
              {local ? <span className="gl-eur" style={{ fontSize: 12, fontWeight: 600, color: "#B9C6D3" }}>{local}</span> : null}
              <button type="button" onClick={() => setQuiz({ step: 0 })} className="gl-unset gl-finder" style={{ alignSelf: "flex-start", marginTop: 4, display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "#DDE5EE" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E2C472" }} />
                Job finder<span style={{ fontWeight: 800, color: "#E2C472" }}><W ph="Check in 5 taps" pc="Check in 5 clicks" /></span>
              </button>
              <div className="gl-lines" style={{ display: "grid", gap: 4, marginTop: 24 }}>
                <button type="button" onClick={() => setQp("city")} aria-label={`Show only jobs in ${j.city}`} className="gl-unset gl-line" style={{ display: "flex", alignItems: "center", gap: 9, padding: "2px 0" }}>
                  <Svg d={PIN} />
                  <span style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}>
                    {j.city}, <W ph={countryName(j.country)} pc={j.country} />
                  </span>
                  <Svg d={CHEVRON} size={14} width={2.8} />
                </button>
                <div className="gl-line" style={{ display: "flex", alignItems: "center", gap: 9, padding: "2px 0" }}>
                  <Svg d={BUILDING} />
                  <span style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}>
                    <span style={{ fontWeight: 600, color: "#B9C6D3" }}>Employer: </span>
                    <span className="gl-emp">{j.employer}</span>
                  </span>
                </div>
              </div>
              <div className="gl-facts" style={{ marginTop: 4, display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700, color: "#DDE5EE" }}>
                {j.facts.map((f) => (
                  <span key={f} style={{ display: "flex", alignItems: "center", gap: 9, padding: "2px 0" }}>
                    <Svg d={/accommodation|housing/i.test(f) ? HOUSE : FACT_ICON} />
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="gl-gap" style={{ flex: 1, minHeight: 22 }} />
          <div className="gl-acts" style={{ flex: "none", display: "flex", gap: 10, padding: "0 18px" }}>
            {j.advert ? (
              <GlimtRecommend id={j.advert.id} advert={adverts[j.advert.id]} check={fitAns ? encodeCheck(fitAns) : null} className="gl-unset gl-btn gl-white" />
            ) : (
              <GlimtApply job={j} check={fitAns ? encodeCheck(fitAns) : null} />
            )}
            <button type="button" onClick={() => setDetails(j)} className="gl-btn gl-ghost">
              Details
            </button>
          </div>
          <div className="gl-foot" style={{ flex: "none", height: 64, display: "flex", alignItems: "center", justifyContent: "center", ["--gl-fh" as string]: `${footH}px`, ["--gl-fp" as string]: `${Math.round(footH * 0.3)}px` }}>
            <span className="gl-nudge" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#DDE5EE" }}>
              <Svg d="M6 15l6-6 6 6" size={16} width={3} />
              <span>
                <span className="gl-ph">{`Swipe up · ${next ? "next job" : "End of the list"}`}</span>
                <span className="gl-pc">{`Scroll down${next ? ` · Next: ${next.title.split(" (")[0]}` : " · End of the list"}`}</span>
              </span>
            </span>
          </div>
        </div>
      </section>
    );
  };

  const fitSection = (i: number) => (
    <section key={`fit-${i}`} className="gl-slide gl-pad" style={{ background: "radial-gradient(110% 60% at 50% 30%, #1E3A5C 0%, #050B12 72%)", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 26px", boxSizing: "border-box" }}>
      <span className="gl-fxl" style={{ position: "absolute", left: 18, top: 78, fontSize: 11, fontWeight: 800, letterSpacing: ".14em", color: "#9FB0C1" }}>FROM GLIMT</span>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 26 }}>
        {shown.slice(0, 3).map((pk) => (
          <button key={pk.id} type="button" onClick={() => setQuiz({ step: 0 })} aria-label={`Check if ${pk.title} fits you`} className="gl-unset gl-peek">
            <Thumb job={pk} size={52} />
            <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}>{pk.title.split(" (")[0]}</span>
            <span style={{ flex: "none", height: 26, padding: "0 10px", borderRadius: 999, background: "rgba(226,196,114,.16)", color: "#E2C472", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center" }}>Fit: ?</span>
          </button>
        ))}
      </div>
      <span style={{ fontSize: 14, fontWeight: 700, color: "#B9C6D3" }}>
        {(() => {
          const n = Math.max(1, Object.keys(seen).length);
          return `You have looked at ${n} ${n === 1 ? "job." : "jobs."}`;
        })()}
      </span>
      <h2 style={{ margin: "6px 0 0", fontSize: 30, lineHeight: 1.12, fontWeight: 800, letterSpacing: "-.02em" }}>Which of them can you apply for?</h2>
      <button type="button" onClick={() => setQuiz({ step: 0 })} className="gl-unset gl-btn gl-gold" style={{ marginTop: 22, height: 54, flex: "none" }}>
        <W ph="Check in 5 taps" pc="Check in 5 clicks" />
      </button>
      <div style={{ marginTop: 14, alignSelf: "center" }}>{lockLine(<span><W ph="Swipe up for the next job" pc="Scroll down for the next job" /></span>)}</div>
    </section>
  );

  const factsSection = (afterJob: number, i: number) => {
    const story = factsFor(afterJob);
    const legal = story.legal?.legalCert ?? null;
    const total = story.pages.length + (legal != null ? 1 : 0);
    const pg = Math.min(page, total - 1);
    const isPay = legal != null && pg === 0;
    const fact = story.pages[legal != null ? pg - 1 : pg];
    const j = shown[afterJob];
    const bg = ["#3A3020", "#1E3A5C", "#2D2A44", "#1F3D33", "#3A2A24", "#2A3446", "#2E2A3C"][pg] ?? "#1E3A5C";
    const active = slots[index] && slotKey(slots[index], index) === `facts-${i}`;
    return (
      <section key={`facts-${i}`} className="gl-slide" style={{ background: `radial-gradient(110% 60% at 50% 30%, ${bg} 0%, #050B12 72%)`, transition: "background .6s" }}>
        <div className="gl-fx gl-fxbar" style={{ position: "absolute", left: 16, right: 16, top: 64, display: "flex", gap: 4 }}>
          {Array.from({ length: total }, (_, k) => (
            <span key={k} style={{ flex: 1, height: 3, borderRadius: 3, background: "rgba(255,255,255,.22)", overflow: "hidden" }}>
              <span className={k === pg && active ? "gl-story" : ""} style={{ display: "block", height: "100%", width: k < pg ? "100%" : 0, background: "#fff" }} />
            </span>
          ))}
        </div>
        {isPay && j?.photo ? (
          <>
            <img src={j.photo} alt="" style={{ position: "absolute", left: -80, top: -80, width: "calc(100% + 160px)", height: 700, objectFit: "cover", filter: "blur(34px) brightness(.55) saturate(1.3)" }} />
            <img className="gl-media" src={j.photo} alt={j.title} style={{ position: "absolute", left: 0, top: 104, width: "100%", height: 270, objectFit: "contain", filter: "drop-shadow(0 18px 40px rgba(0,0,0,.45))" }} />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,11,18,.25) 0%, rgba(5,11,18,0) 30%, rgba(5,11,18,.75) 52%, #050B12 72%)" }} />
          </>
        ) : null}
        <span className="gl-fxl" style={{ position: "absolute", left: 18, top: 78, zIndex: 1, fontSize: 11, fontWeight: 800, letterSpacing: ".14em", color: "#DDE5EE" }}>FROM GLIMT · GOOD TO KNOW</span>
        <div key={pg} className="gl-fx" style={{ position: "absolute", left: 26, right: 26, top: 120, bottom: 160, display: "flex", flexDirection: "column", justifyContent: isPay ? "flex-end" : "center" }}>
          {isPay && story.legal ? (
            <>
              <span className="gl-fact" style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>
                {story.legal.label.toUpperCase()} IN NORWAY
              </span>
              <h2 className="gl-fact" style={{ margin: "6px 0 0", fontSize: 32, lineHeight: 1.1, fontWeight: 800, letterSpacing: "-.02em" }}>
                What would you earn?
              </h2>
              <div className="gl-fact" style={{ marginTop: 16, display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontSize: 72, lineHeight: 0.95, fontWeight: 800, letterSpacing: "-.04em", color: "#F0D58A", textShadow: "0 0 34px rgba(226,196,114,.55)", fontVariantNumeric: "tabular-nums" }}>{(count ?? legal ?? 0).toFixed(2)}</span>
                <span style={{ fontSize: 18, fontWeight: 800, color: "#F0D58A" }}>
                  NOK
                  <br />
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#DDE5EE" }}>an hour</span>
                </span>
              </div>
              <span className="gl-fact" style={{ marginTop: 12, fontSize: 15, lineHeight: 1.45, fontWeight: 600 }}>
                The least you can be paid by law, with a trade certificate approved in Norway.
              </span>
              {story.legal.legalNoneYear != null && story.legal.legalNoneNew != null ? (
                <span className="gl-fact" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.45, color: "#B9C6D3" }}>
                  {`Without one: ${story.legal.legalNoneYear.toFixed(2)} after a year in the trade, ${story.legal.legalNoneNew.toFixed(2)} when you are new.`}
                </span>
              ) : null}
              <span className="gl-fact" style={{ marginTop: 12, fontSize: 11, color: "#8A97A5" }}>
                Source: Regulation on general application of the collective agreement for building sites, FOR-2026-10-22-2234, section 4, in force 6 November 2026
              </span>
            </>
          ) : fact ? (
            <>
              <span className="gl-fact" style={{ width: 64, height: 64, borderRadius: 20, background: "rgba(226,196,114,.14)", boxShadow: "inset 0 0 0 1.5px rgba(226,196,114,.6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Svg d={fact.icon} size={30} />
              </span>
              <span className="gl-fact" style={{ marginTop: 20, fontSize: 12, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>
                {fact.eyebrow}
              </span>
              <h2 className="gl-fact" style={{ margin: "8px 0 0", fontSize: 28, lineHeight: 1.15, fontWeight: 800, letterSpacing: "-.02em" }}>
                {fact.title}
              </h2>
              <div className="gl-fact" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                {fact.lines.map((ln) => (
                  <span key={ln} style={{ display: "flex", gap: 10, fontSize: 15, lineHeight: 1.45, color: "#DDE5EE" }}>
                    <span style={{ flex: "none", marginTop: 8, width: 6, height: 6, borderRadius: "50%", background: "#E2C472" }} />
                    {ln}
                  </span>
                ))}
              </div>
              <span className="gl-fact" style={{ marginTop: 16, fontSize: 11, color: "#8A97A5" }}>
                Source: {fact.source}
              </span>
            </>
          ) : null}
        </div>
        <button type="button" aria-label="Previous" onClick={() => (window.clearInterval(timers.current.page), setPage((p) => Math.max(0, p - 1)))} className="gl-unset" style={{ position: "absolute", left: 0, top: 100, width: "35%", bottom: 170 }} />
        <button type="button" aria-label="Next" onClick={() => (window.clearInterval(timers.current.page), setPage((p) => Math.min(total - 1, p + 1)))} className="gl-unset" style={{ position: "absolute", right: 0, top: 100, width: "65%", bottom: 170 }} />
        <div className="gl-fx" style={{ position: "absolute", left: 26, right: 26, bottom: 70, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <button type="button" onClick={() => (window.clearInterval(timers.current.page), setPayOpen(true))} className="gl-unset gl-btn gl-gold" style={{ alignSelf: "stretch", height: 54, flex: "none" }}>
            Check my pay
          </button>
          {lockLine(
            <>
              <Svg d="M6 15l6-6 6 6" size={16} width={3} />
              <span><W ph="Tap for more · Swipe up for the next job" pc="Click for more · Scroll down for the next job" /></span>
            </>,
            "Tap for more · ",
          )}
        </div>
      </section>
    );
  };

  const payHref = (() => {
    const s = slots[index];
    const afterJob = s?.kind === "facts" ? s.afterJob : -1;
    const key = shown[afterJob]?.fit?.trade_key ?? null;
    const slug = key ? pay.trades[key]?.slug : null;
    return slug ? `/pay/${encodeURIComponent(slug)}` : "/pay";
  })();

  const qpRows = (() => {
    if (!qp) return [];
    const val = (j: GlimtJob) => (qp === "city" ? j.city : qp === "role" ? j.title : j.industry);
    const names = [...new Set(jobs.map(val))];
    const all = { role: "All roles", city: "All cities", industry: "All categories" }[qp];
    const q = qpSearch.trim().toLowerCase();
    return [{ name: all, value: null as string | null, n: jobs.length }, ...names.map((name) => ({ name, value: name, n: jobs.filter((j) => val(j) === name).length }))].filter(
      (r) => !q || r.value === null || r.name.toLowerCase().includes(q),
    );
  })();

  return (
    <div className="glimt" role="region" aria-label="Glimt: jobs one at a time" style={{ position: "fixed", inset: 0, zIndex: 1000, overflow: "hidden", background: "#050B12", color: "#fff", fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <style>{GLIMT_CSS}</style>
      <div
        ref={feedRef}
        className="gl-feed"
        onScroll={onScroll}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = t ? { x: t.clientX, y: t.clientY, edge: t.clientX < 24 } : null;
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          const from = touch.current;
          touch.current = null;
          if (!t || !from || from.edge) return;
          const dx = from.x - t.clientX;
          const dy = from.y - t.clientY;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) side(dx);
        }}
        style={{ position: "absolute", inset: 0, overflowY: lock > 0 ? "hidden" : "scroll", touchAction: lock > 0 ? "none" : "auto", scrollSnapType: "y mandatory", scrollbarWidth: "none" }}
      >
        {slots.map((s, i) => {
          // Pages of 20 ahead of the swipe: what lies further down is drawn when the person gets near it.
          if (i > index + 20) return <section key={slotKey(s, i)} className="gl-slide" aria-hidden="true" />;
          if (s.kind === "job") return shown[s.index] ? jobSection(shown[s.index], i) : null;
          if (s.kind === "fit") return fitSection(i);
          return factsSection(s.afterJob, i);
        })}
        <section className="gl-slide gl-pad" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 30px", boxSizing: "border-box", textAlign: "center", background: `radial-gradient(120% 70% at 50% 35%, ${tint[shown[shown.length - 1]?.id ?? ""] ?? "#0D1B2A"} 0%, #050B12 70%)` }}>
          <span style={{ width: 72, height: 72, borderRadius: "50%", background: "rgba(95,211,154,.16)", boxShadow: "inset 0 0 0 1.5px #5FD39A", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Svg d="M5 12l5 5L19 7" size={34} stroke="#5FD39A" width={2.6} />
          </span>
          <h2 style={{ margin: "22px 0 0", fontSize: 26, lineHeight: 1.18, fontWeight: 800, letterSpacing: "-.02em" }}>{filtered ? "You have seen every job for this choice" : "You have seen every job"}</h2>
          <p style={{ margin: "10px 0 0", fontSize: 15, lineHeight: 1.5, color: "#C5D0DB" }}>{filtered ? "There are more jobs in other cities and roles." : "New jobs show up here first, marked New. With a profile, we show you the ones that might fit you"}</p>
          {filtered ? (
            <button type="button" onClick={() => (setFilter({ city: null, role: null, industry: null }), setFitOnly(false), setIndex(0), toTop())} className="gl-unset gl-btn gl-gold" style={{ marginTop: 26, width: "100%", height: 54, flex: "none" }}>
              Show all jobs
            </button>
          ) : (
            <a href={`${REG}?source=glimt${fitAns ? `&check=${encodeURIComponent(encodeCheck(fitAns))}` : ""}`} className="gl-btn gl-gold" style={{ marginTop: 26, width: "100%", height: 54, flex: "none" }}>
              Create a profile
            </a>
          )}
          <button type="button" onClick={() => toTop(true)} className="gl-unset" style={{ marginTop: 14, fontSize: 14, fontWeight: 700, color: "#DDE5EE", padding: 6 }}>
            Back to the first job
          </button>
        </section>
      </div>

      {cur && index < endIndex ? (
        <div className="gl-rail" data-card={cur.video ? undefined : ""} style={{ position: "absolute", right: 14, bottom: 136, zIndex: 3, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, ["--gl-rt" as string]: `${railTop}px` }}>
          <div role="img" aria-label={`${cur.views + (viewed[cur.id] ? 1 : 0)} views`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            {railBtn(
              <svg aria-hidden="true" viewBox="0 0 24 24" style={{ width: 22, height: 22, fill: "none", stroke: "#fff", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }}>
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
              </svg>,
              cur.views + (viewed[cur.id] ? 1 : 0),
              { background: "rgba(13,27,42,.55)" },
            )}
          </div>
          <button type="button" aria-label="Like" aria-pressed={Boolean(liked[cur.id])} className={`gl-unset gl-railbtn ${liked[cur.id] ? "gl-on" : ""}`} onClick={() => toggleLike(cur)}>
            {railBtn(<Svg d={HEART} size={23} stroke={liked[cur.id] ? "#FF4D6D" : "#fff"} fill={liked[cur.id] ? "#FF4D6D" : "none"} width={1.8} />, Math.max(0, cur.likes + (likeDelta[cur.id] ?? 0)))}
          </button>
          {(() => {
            const trigger = railBtn(
              <svg aria-hidden="true" viewBox="0 0 24 24" style={{ width: 21, height: 21, fill: "none", stroke: "#fff", strokeWidth: 2, strokeLinecap: "round" }}>
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
              </svg>,
              cur.shares + (shareDelta[cur.id] ?? 0),
            );
            const onCounted = () => setShareDelta((d) => ({ ...d, [cur.id]: (d[cur.id] ?? 0) + 1 }));
            return cur.advert ? (
              <GlimtMarketShare key={`s-${cur.id}`} job={cur} className="gl-unset gl-railbtn" onCounted={onCounted} trigger={trigger} />
            ) : (
              <JobShareButton id={cur.id} title={cur.title} path={cur.href} className="gl-unset gl-railbtn" onCounted={onCounted} trigger={trigger} />
            );
          })()}
          {cur.advert ? (
            // Save on a public advert is its market page's Keep, which needs no account.
            <button type="button" aria-label={kept[cur.id] ? "Saved" : "Save"} aria-pressed={Boolean(kept[cur.id])} className="gl-unset gl-railbtn" onClick={() => keepAdvert(cur)}>
              {railBtn(<Svg d="M6 3h12v18l-6-4.5L6 21z" size={21} stroke="#fff" fill={kept[cur.id] ? "#fff" : "none"} />, kept[cur.id] ? "Saved" : "Save")}
            </button>
          ) : (
            <button type="button" aria-label="Save" className="gl-unset gl-railbtn" onClick={() => (navigator.vibrate?.(12), setAskSave(true))}>
              {railBtn(<Svg d="M6 3h12v18l-6-4.5L6 21z" size={21} stroke="#fff" />, "Save")}
            </button>
          )}
        </div>
      ) : null}

      <header className="gl-head" style={{ position: "absolute", left: 0, right: 0, top: 0, padding: "18px 16px 0", display: "flex", flexDirection: "column", gap: 12, pointerEvents: "none", zIndex: 4 }}>
        <div style={{ height: 3, borderRadius: 3, background: "rgba(255,255,255,.22)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${shown.length ? (Math.min(jobsUpTo, shown.length) / shown.length) * 100 : 0}%`, background: "#E2C472", transition: "width .4s" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", pointerEvents: "auto" }}>
          <button type="button" onClick={onClose} aria-label="Back to the job list" className="gl-unset gl-glass" style={{ width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Svg d="M15 18l-6-6 6-6" size={22} stroke="#fff" width={2.2} />
          </button>
          <div className="gl-glass" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 999 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#C9A84C", boxShadow: "0 0 10px #C9A84C" }} />
            <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: ".02em" }}>Glimt</span>
            <span style={{ fontSize: 13, color: "#B9C6D3", fontWeight: 600 }}>{`${Math.min(jobsUpTo, shown.length)} of ${shown.length}`}</span>
          </div>
          <button type="button" onClick={() => setFiltersOpen(true)} aria-label="Filters" className="gl-unset gl-glass" style={{ height: 40, padding: "0 14px", borderRadius: 999, display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 800 }}>
            <Svg d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4" size={16} stroke="#fff" width={2.2} />
            Filters
            {filterCount ? <span style={{ minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{filterCount}</span> : null}
          </button>
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap", pointerEvents: "auto" }}>
          {filter.city ? <Chip label={filter.city} onClear={() => (setFilter((f) => ({ ...f, city: null })), setIndex(0))} /> : null}
          {fitOnly ? <Chip label="Might fit you" green onClear={() => (setFitOnly(false), setIndex(0))} /> : null}
          {filter.role ? <Chip label={filter.role} onClear={() => (setFilter((f) => ({ ...f, role: null })), setIndex(0))} /> : null}
          {filter.industry ? <Chip label={filter.industry.charAt(0) + filter.industry.slice(1).toLowerCase()} onClear={() => (setFilter((f) => ({ ...f, industry: null })), setIndex(0))} /> : null}
        </div>
      </header>

      {filtersOpen
        ? sheet(() => setFiltersOpen(false), "Filters", (
            <>
              <div style={{ fontSize: 18, fontWeight: 800 }}>Filters</div>
              {(["industry", "role", "city"] as const).map((k) => (
                <button key={k} type="button" className="gl-unset gl-qprow" style={{ background: "#fff", color: "#0D1B2A" }} onClick={() => (setFiltersOpen(false), setQp(k))}>
                  <span>{{ industry: "Category", role: "Role", city: "City" }[k]}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: filter[k] ? "#8A6D1E" : "#5B6B7B" }}>{filter[k] ? (k === "industry" ? filter[k]!.charAt(0) + filter[k]!.slice(1).toLowerCase() : filter[k]) : "All"}</span>
                </button>
              ))}
              <button
                type="button"
                className="gl-unset gl-qprow"
                style={{ background: fitOnly ? "#DDF3E6" : "#fff", color: "#0D1B2A" }}
                onClick={() => {
                  setFiltersOpen(false);
                  if (!fitAns) return setQuiz({ step: 0 });
                  setFitOnly((v) => !v);
                  setIndex(0);
                  toTop();
                }}
              >
                <span>Only jobs that might fit me</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: fitOnly ? "#1F5C3A" : "#5B6B7B" }}>{!fitAns ? "Answer 5 questions" : fitOnly ? "On" : "Off"}</span>
              </button>
              {filtered ? (
                <button type="button" onClick={() => (setFilter({ city: null, role: null, industry: null }), setFitOnly(false), setFiltersOpen(false), setIndex(0), toTop())} className="gl-unset" style={{ alignSelf: "center", fontSize: 14, fontWeight: 700, color: "#5B6B7B", padding: 6 }}>
                  Show all jobs
                </button>
              ) : null}
            </>
          ))
        : null}

      {qp
        ? sheet(
            () => (setQp(null), setQpSearch("")),
            { role: "Choose a role", city: "Choose a city", industry: "Choose a category" }[qp],
            <>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{{ role: "Choose a role", city: "Choose a city", industry: "Choose a category" }[qp]}</div>
              <input aria-label="Search" placeholder={{ role: "Search a role", city: "Search a city", industry: "Search a category" }[qp]} value={qpSearch} onChange={(e) => setQpSearch(e.target.value)} className="gl-input" />
              <div style={{ maxHeight: 360, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                {qpRows.map((r) => {
                  const on = filter[qp] === r.value;
                  return (
                    <button
                      key={r.name}
                      type="button"
                      className="gl-unset gl-qprow"
                      style={{ background: on ? "#0D1B2A" : "#fff", color: on ? "#fff" : "#0D1B2A" }}
                      onClick={() => {
                        setFilter((f) => ({ ...f, [qp]: r.value }));
                        setQp(null);
                        setQpSearch("");
                        setIndex(0);
                        toTop();
                      }}
                    >
                      <span>{qp === "industry" && r.value ? r.name.charAt(0) + r.name.slice(1).toLowerCase() : r.name}</span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: on ? "#C5D0DB" : "#5B6B7B" }}>{r.n === 1 ? "1 job" : `${r.n} jobs`}</span>
                    </button>
                  );
                })}
              </div>
            </>,
          )
        : null}

      {askSave
        ? sheet(
            () => setAskSave(false),
            "Sign in to save",
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ flex: "none", width: 44, height: 44, borderRadius: 14, background: "#FBF3DC", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Svg d="M6 3h12v18l-6-4.5L6 21z" size={22} stroke="#8A6D1E" />
                </span>
                <span style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.25 }}>Sign in to save this job to your profile</span>
              </div>
              <a href={signInHref} className="gl-btn" style={{ background: "#0D1B2A", color: "#fff", height: 52 }}>
                Sign in
              </a>
              <a href={`${REG}?source=glimt${fitAns ? `&check=${encodeURIComponent(encodeCheck(fitAns))}` : ""}`} className="gl-btn" style={{ background: "#fff", boxShadow: "inset 0 0 0 1.5px #0D1B2A", color: "#0D1B2A", height: 52 }}>
                Create a profile
              </a>
              <button type="button" onClick={() => setAskSave(false)} className="gl-unset" style={{ alignSelf: "center", fontSize: 14, fontWeight: 700, color: "#5B6B7B", padding: 6 }}>
                Not now
              </button>
            </>,
            // Above the Details screen (7): Save pressed there opened this sheet behind it.
            8,
          )
        : null}

      {quiz
        ? sheet(
            () => setQuiz(null),
            "Job finder",
            quiz.step < 5 ? (
              <>
                <div style={{ display: "flex", gap: 6 }}>
                  {QS.map((_, k) => (
                    <span key={k} style={{ flex: 1, height: 4, borderRadius: 4, background: k <= quiz.step ? "#C9A84C" : "#DCE1E6" }} />
                  ))}
                </div>
                <div style={{ fontSize: 22, lineHeight: 1.2, fontWeight: 800 }}>{quiz.list ? "Which trade?" : QS[quiz.step]}</div>
                {quiz.list ? <input aria-label="Search a trade" placeholder="Search a trade" value={quiz.search ?? ""} onChange={(e) => setQuiz({ ...quiz, search: e.target.value })} className="gl-input" /> : null}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: quiz.list ? 360 : "none", overflowY: "auto" }}>
                  {quiz.step === 0 && quiz.list
                    ? trades
                        .filter((t) => !quiz.search || t.label.toLowerCase().includes(quiz.search.trim().toLowerCase()))
                        .map((t) => optBtn(t.label, () => setQuiz({ step: 1, trade: t.label, family: t.family })))
                    : quiz.step === 0
                      ? [...jobTrades.map((t) => optBtn(t.label, () => setQuiz({ step: 1, trade: t.label, family: t.family }))), optBtn("Another trade", () => setQuiz({ ...quiz, list: true }))]
                      : quiz.step === 1
                        ? YEARS_OPTS.map((o) => optBtn(o.label, () => setQuiz({ ...quiz, step: 2, years: o.v })))
                        : quiz.step === 2
                          ? [optBtn("Yes", () => setQuiz({ ...quiz, step: 3, here: true })), optBtn("No", () => setQuiz({ ...quiz, step: 3, here: false }))]
                          : quiz.step === 3
                            ? [optBtn("Yes", () => setQuiz({ ...quiz, step: 4, dnr: true }), "dy"), optBtn("No", () => setQuiz({ ...quiz, step: 4, dnr: false }), "dn")]
                            : LANG_OPTS.map((o) => optBtn(o.label, () => finishQuiz(quiz, o.v)))}
                </div>
              </>
            ) : result && fitAns ? (
              <>
                <div style={{ fontSize: 24, lineHeight: 1.2, fontWeight: 800 }}>
                  {!result.hasTrade
                    ? `No ${fitAns.trade} job here yet`
                    : result.n === 0
                      ? "None of the jobs here fit you yet"
                      : result.n === 1
                        ? `1 of the ${jobs.length} jobs here might fit you`
                        : `${result.n} of the ${jobs.length} jobs here might fit you`}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {answerPills(fitAns).map((p) => (
                    <span key={p} className="gl-pill">
                      {p}
                    </span>
                  ))}
                </div>
                {result.hasTrade ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {result.rows.map(({ j, tag }) => (
                      <div key={j.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: 8, borderRadius: 14, background: "#fff", boxShadow: "0 0 0 1px rgba(13,27,42,.06)" }}>
                        <Thumb job={j} size={44} />
                        <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 800 }}>{j.title.split(" (")[0]}</span>
                        {tag === null ? null : (
                        <span
                          style={{
                            flex: "none",
                            height: 24,
                            padding: "0 9px",
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 800,
                            display: "flex",
                            alignItems: "center",
                            background: tag === "fits" ? "#DDF3E6" : tag === "other_trade" ? "#EEF1F4" : "#FBF3DC",
                            color: tag === "fits" ? "#1F5C3A" : tag === "other_trade" ? "#5B6B7B" : "#8A6D1E",
                          }}
                        >
                          {FIT_TAG_TEXT[tag]}
                        </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
                <div style={{ fontSize: 13, lineHeight: 1.45, color: "#5B6B7B" }}>
                  {!result.hasTrade
                    ? "Firms also send us requests that are not on the site. With a profile in your trade, you can be presented when a request fits you."
                    : fitAns.language === "neither"
                      ? "The jobs here need English or Norwegian. With a profile, we show you the new jobs that might fit you."
                      : "With a profile, we show you the new jobs that might fit you."}
                </div>
                <a href={`${REG}?source=glimt&check=${encodeURIComponent(encodeCheck(fitAns))}`} className="gl-btn" style={{ background: "#1F7A4D", color: "#fff", height: 54 }}>
                  Create my profile
                </a>
                {result.n > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuiz(null);
                      setFitOnly(true);
                      setFilter({ city: null, role: null, industry: null });
                      setIndex(0);
                      toTop();
                    }}
                    className="gl-unset gl-btn"
                    style={{ height: 48, background: "#fff", boxShadow: "inset 0 0 0 1.5px #0D1B2A", color: "#0D1B2A", fontSize: 15 }}
                  >
                    {result.n === 1 ? "Show the job that might fit" : `Show the ${result.n} that might fit`}
                  </button>
                ) : null}
                <button type="button" onClick={() => setQuiz(null)} className="gl-unset" style={{ alignSelf: "center", fontSize: 14, fontWeight: 700, color: "#5B6B7B", padding: 6 }}>
                  Keep looking
                </button>
              </>
            ) : null,
            8,
          )
        : null}

      {payOpen ? (
        <div role="dialog" aria-label="Check my pay" style={{ position: "absolute", inset: 0, zIndex: 9, background: "#0D1B2A" }}>
          <iframe src={payHref} title="Check my pay" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block" }} />
          <button type="button" onClick={() => setPayOpen(false)} aria-label="Back to the jobs" className="gl-unset" style={{ position: "absolute", right: 14, top: 14, width: 40, height: 40, borderRadius: "50%", background: "rgba(13,27,42,.75)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Svg d="M6 6l12 12M18 6L6 18" size={18} stroke="#fff" width={2.6} />
          </button>
        </div>
      ) : null}

      {details?.advert ? (
        <GlimtPublicDetails
          job={details}
          advert={adverts[details.advert.id]}
          check={fitAns ? encodeCheck(fitAns) : null}
          onBack={() => setDetails(null)}
          onSave={() => keepAdvert(details)}
          saved={Boolean(kept[details.id])}
          liked={Boolean(liked[details.id])}
          likes={Math.max(0, details.likes + (likeDelta[details.id] ?? 0))}
          onLike={() => toggleLike(details)}
        />
      ) : details ? <GlimtDetails job={details} pay={pay} check={fitAns ? encodeCheck(fitAns) : null} onBack={() => setDetails(null)} onSave={() => setAskSave(true)} liked={Boolean(liked[details.id])} likes={Math.max(0, details.likes + (likeDelta[details.id] ?? 0))} onLike={() => toggleLike(details)} /> : null}
    </div>
  );
}

function Chip({ label, onClear, green = false }: { label: string; onClear: () => void; green?: boolean }) {
  return (
    <button type="button" onClick={onClear} aria-label={`Clear ${label}`} className="gl-unset" style={{ display: "flex", alignItems: "center", gap: 6, height: 30, padding: "0 10px", borderRadius: 999, background: green ? "#DDF3E6" : "#E2C472", color: green ? "#1F5C3A" : "#0D1B2A", fontSize: 12, fontWeight: 800 }}>
      {green ? <Svg d="M5 12l5 5L20 7" size={14} stroke="currentColor" width={2.6} /> : null}
      {label}
      <Svg d="M6 6l12 12M18 6L6 18" size={13} stroke="currentColor" width={2.8} />
    </button>
  );
}

/** The adverts already read in this visit, by slug: a job opened twice is read once. */
const ADVERTS = new Map<string, GlimtAdvert>();

/**
 * Board 2: the job opened, as ONE complete screen (his report, 8 December 2026:
 * Details showed a part and a link led to a second screen with the rest). The
 * photo and the title, the round buttons, the key facts in one card, the video,
 * what the job asks, the advert's own text, its certificates and skills, the
 * reference, and Apply. The facts come with the feed; the advert's text and
 * questions are read once when the screen opens (loadGlimtAdvert), and the link
 * to the job page is shown only if that reading fails.
 *
 * The panel itself never scrolls: on a phone the photo and the text scroll
 * under the round buttons and the Apply bar; on a computer the photo stays as
 * the head, the text scrolls between it and the bar, and a press on the dark
 * area around the window closes it. Nothing here is position: fixed, because
 * the computer window is moved with a transform and fixed children would then
 * scroll with the text (his report the same day: "sunt nereguli").
 * Swipe right goes back, swipe left saves. An outside video link loads only
 * when pressed.
 */
function GlimtDetails({ job, pay, check, onBack, onSave, liked, likes, onLike }: { job: GlimtJob; pay: GlimtPayFacts; check: string | null; onBack: () => void; onSave: () => void; liked: boolean; likes: number; onLike: () => void }) {
  const [play, setPlay] = useState(false);
  const [advert, setAdvert] = useState<GlimtAdvert | "loading" | "missing">(() => (job.slug ? (ADVERTS.get(job.slug) ?? "loading") : "missing"));
  const touch = useRef<{ x: number; y: number } | null>(null);
  const local = payInEuro(job.hourly, pay);

  useEffect(() => {
    const slug = job.slug;
    if (!slug || ADVERTS.has(slug)) return;
    let live = true;
    loadGlimtAdvert(slug)
      .then((a) => {
        if (a) ADVERTS.set(slug, a);
        if (live) setAdvert(a ?? "missing");
      })
      .catch(() => {
        if (live) setAdvert("missing");
      });
    return () => {
      live = false;
    };
  }, [job.slug]);

  const full = typeof advert === "string" ? null : advert;
  const embed = (() => {
    const link = job.videoLink ?? "";
    const yt = /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/.exec(link);
    if (yt) return { src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1`, from: "YouTube" };
    const tt = /tiktok\.com\/.*\/video\/(\d+)/.exec(link);
    if (tt) return { src: `https://www.tiktok.com/embed/v2/${tt[1]}`, from: "TikTok" };
    return null;
  })();
  // Key facts first. A fact the job does not hold has no row.
  const rows: Array<[string, ReactNode]> = [
    ["Pay", <>{job.pay}{local ? <span style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#5B6B7B" }}>{local}</span> : null}</>],
    [
      "Where",
      <>
        {job.city}, {job.country}
        <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${job.city}, ${job.country}`)}`} target="_blank" rel="noopener noreferrer" style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#8A6D1E" }}>
          Open the map
        </a>
      </>,
    ],
    ["Hours", job.hours],
    ["Contract", job.contract],
    ["Employer", job.employer],
    ["Rotation", job.rotation],
    ["Shift", job.shift],
    ["Housing", job.housing],
    ["Travel", job.travel],
    ["Start", full?.start ?? null],
    ["Employment type", full?.employment ?? null],
    ["Posted", job.posted ? new Date(job.posted).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null],
  ];
  // The job page's chips: the certificates and every skill once the advert is read, the list's skills until then.
  const certificates = full?.certificates ?? [];
  const skills = full ? full.skills : job.needs;
  const chips = [...new Set([...certificates, ...skills])];
  const bullets = (items: string[]) => (
    <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6, fontSize: 15 }}>
      {items.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
  return (
    <>
      <div className="gl-dscrim" aria-hidden="true" onClick={onBack} style={{ position: "absolute", inset: 0, zIndex: 7, background: "rgba(5,11,18,.72)" }} />
      <div
        role="dialog"
        aria-label={job.title}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          const from = touch.current;
          touch.current = null;
          if (!t || !from) return;
          const dx = from.x - t.clientX;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(from.y - t.clientY) * 1.5) {
            if (dx < 0) onBack();
            else onSave();
          }
        }}
        className="gl-details"
        style={{ position: "absolute", inset: 0, zIndex: 7, background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <div className="gl-dscroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <div className="gl-dhead" style={{ position: "relative", flex: "none", height: 300, background: "#050B12", overflow: "hidden" }}>
            <img src={job.photo} alt="" style={{ position: "absolute", inset: -60, width: "calc(100% + 120px)", height: 420, objectFit: "cover", filter: "blur(30px) brightness(.55)" }} />
            <img src={job.photo} alt={job.title} style={{ position: "relative", width: "100%", height: "100%", objectFit: "contain" }} />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,11,18,.2), rgba(5,11,18,.85))" }} />
            <button type="button" onClick={onBack} aria-label="Back to the feed" className="gl-unset gl-glass" style={{ position: "absolute", left: 16, top: 18, width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Svg d="M15 18l-6-6 6-6" size={22} stroke="#fff" width={2.2} />
            </button>
            <div className="gl-dtitle" style={{ position: "absolute", left: 18, right: 80, bottom: 16, color: "#fff" }}>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>{job.industry}</span>
              <h2 style={{ margin: "4px 0 0", fontSize: 24, lineHeight: 1.15, fontWeight: 800 }}>{job.title}</h2>
              {job.tradeNo ? (
                <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600, color: "#C5D0DB" }}>
                  Norwegian: <span lang="nb">{job.tradeNo}</span>
                </p>
              ) : null}
              {job.norwegianRequired ? <span style={{ display: "inline-flex", alignItems: "center", marginTop: 6, height: 22, padding: "0 9px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 12, fontWeight: 800 }}>Norwegian required</span> : null}
            </div>
          </div>
          <div className="gl-dbody" style={{ padding: "18px 70px 110px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
            <section className="gl-card">
              {rows
                .filter(([, v]) => v != null && v !== "")
                .map(([k, v]) => (
                  <div key={k} className="gl-row">
                    <span style={{ color: "#5B6B7B", fontWeight: 600 }}>{k}</span>
                    <span style={{ fontWeight: 800, textAlign: "right" }}>{v}</span>
                  </div>
                ))}
            </section>
            {embed ? (
              <section className="gl-card" style={{ padding: 0, overflow: "hidden" }}>
                {play ? (
                  <iframe title="Video of the job" src={embed.src} allow="autoplay; encrypted-media" allowFullScreen style={{ width: "100%", aspectRatio: "16 / 9", border: 0, display: "block" }} />
                ) : (
                  <button type="button" onClick={() => setPlay(true)} aria-label="Play the video of the job" className="gl-unset" style={{ position: "relative", display: "block", width: "100%", aspectRatio: "16 / 9", background: `#0D1B2A url(${job.photo}) center / cover` }}>
                    <span style={{ position: "absolute", left: "50%", top: "50%", width: 64, height: 64, margin: "-32px 0 0 -32px", borderRadius: "50%", background: "rgba(13,27,42,.75)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Svg d="M8 5v14l11-7z" size={28} stroke="none" fill="#fff" />
                    </span>
                  </button>
                )}
                <p style={{ margin: 0, padding: "10px 14px", fontSize: 13, color: "#5B6B7B" }}>{`Plays from ${embed.from} when you press it.`}</p>
              </section>
            ) : null}
            {full && (full.required.length || full.preferred.length) ? (
              <section>
                <h3 className="gl-h3">What you need for this job</h3>
                {full.required.length ? bullets(full.required) : null}
                {full.preferred.length ? (
                  <>
                    <h4 style={{ margin: full.required.length ? "12px 0 6px" : "0 0 6px", fontSize: 12, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "#5B6B7B" }}>Helps, but not required</h4>
                    {bullets(full.preferred)}
                  </>
                ) : null}
              </section>
            ) : null}
            {advert === "loading" ? (
              <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#5B6B7B" }}>
                Loading the advert
              </p>
            ) : full?.html ? (
              <section>
                <h3 className="gl-h3">About the job</h3>
                <div className="gl-card" style={{ padding: 16 }}>
                  <div className="am-prose" dangerouslySetInnerHTML={{ __html: full.html }} />
                </div>
                {full.htmlNo ? (
                  <details className="gl-card" style={{ marginTop: 10, padding: "12px 16px" }}>
                    <summary style={{ cursor: "pointer", fontSize: 15, fontWeight: 800 }}>{LANGUAGE_LABELS.no}</summary>
                    <div lang="nb" className="am-prose" style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: full.htmlNo }} />
                  </details>
                ) : null}
              </section>
            ) : advert === "missing" && job.slug ? (
              // Only when the advert could not be read here: the job page still holds it.
              <section>
                <h3 className="gl-h3">About the job</h3>
                <a href={job.href} style={{ fontSize: 15, fontWeight: 700, color: "#8A6D1E" }}>
                  Read the whole advert
                </a>
              </section>
            ) : null}
            {chips.length ? (
              <section>
                <h3 className="gl-h3">{certificates.length ? "Certificates and skills" : "Skills"}</h3>
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {chips.map((c) => (
                    <li key={c} style={{ padding: "5px 11px", borderRadius: 999, background: "#fff", boxShadow: "0 0 0 1px rgba(13,27,42,.1)", fontSize: 13, fontWeight: 700 }}>
                      {c}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#3D4C5C" }}>{job.nextStep}</p>
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: "#5B6B7B" }}>
              {job.reference ? `Reference ${job.reference}. ` : ""}
              {job.certificate}. Open to EU and EEA citizens with a passport or national ID card. The advert says whether travel is included.
            </p>
          </div>
        </div>
        <div className="gl-drail" style={{ position: "absolute", right: 14, top: 170, zIndex: 2, display: "flex", flexDirection: "column", gap: 10, alignItems: "center", color: "#fff" }}>
          <span role="img" aria-label={`${job.views} views`} className="gl-dround">
            <svg aria-hidden="true" viewBox="0 0 24 24" style={{ width: 20, height: 20, fill: "none", stroke: "#fff", strokeWidth: 2 }}>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <small>{job.views}</small>
          </span>
          <button type="button" aria-label="Like" aria-pressed={liked} onClick={onLike} className="gl-unset gl-dround">
            <Svg d={HEART} size={20} stroke={liked ? "#FF4D6D" : "#fff"} fill={liked ? "#FF4D6D" : "none"} width={1.8} />
            <small>{likes}</small>
          </button>
          <JobShareButton id={job.id} title={job.title} path={job.href} className="gl-unset gl-dround" trigger={<Svg d="M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4" size={20} stroke="#fff" />} />
          <button type="button" aria-label="Save" onClick={onSave} className="gl-unset gl-dround">
            <Svg d="M6 3h12v18l-6-4.5L6 21z" size={20} stroke="#fff" />
          </button>
        </div>
        <div className="gl-dbar" style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2, padding: "12px 18px 22px", background: "linear-gradient(180deg, rgba(244,242,238,0), #F4F2EE 30%)" }}>
          <GlimtApply job={job} check={check} tall />
        </div>
      </div>
    </>
  );
}

/**
 * ORDER 860, DO 5: Details of a public advert, in Glimt and complete, without a second screen. The
 * same panel as our own jobs' Details, with what the market job page shows for the advert: its pay,
 * where, the employer as the page names it, the Key facts rows, and the advert's words in English
 * (the stored translation, with its note and the link to the source), then Recommend me. The
 * record is read once in the visit (loadGlimtMarketAdvert); until it arrives the panel says so.
 */
function GlimtPublicDetails({
  job,
  advert,
  check,
  onBack,
  onSave,
  saved,
  liked,
  likes,
  onLike,
}: {
  job: GlimtJob;
  advert: GlimtMarketAdvert | "missing" | undefined;
  check: string | null;
  onBack: () => void;
  onSave: () => void;
  saved: boolean;
  liked: boolean;
  likes: number;
  onLike: () => void;
}) {
  const t = MARKET_TEXTS.en;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pub = job.advert!;
  const full = advert && advert !== "missing" ? advert : null;
  const closed = full?.state === "closed";
  const where = job.city === "Norway" ? "Norway" : `${job.city}, Norway`;
  const rows: Array<[string, ReactNode, string[]]> = [
    [t.pay, full?.pay ?? job.pay, []],
    [
      "Where",
      <>
        {where}
        <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(where)}`} target="_blank" rel="noopener noreferrer" style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#8A6D1E" }}>
          Open the map
        </a>
      </>,
      [],
    ],
    ["Employer", job.employer, []],
    ...(full?.facts ?? []).map((r): [string, ReactNode, string[]] => [r.label, r.value, r.notes]),
  ];
  return (
    <>
      <div className="gl-dscrim" aria-hidden="true" onClick={onBack} style={{ position: "absolute", inset: 0, zIndex: 7, background: "rgba(5,11,18,.72)" }} />
      <div
        role="dialog"
        aria-label={job.title}
        onTouchStart={(e) => {
          const p = e.touches[0];
          touch.current = p ? { x: p.clientX, y: p.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const p = e.changedTouches[0];
          const from = touch.current;
          touch.current = null;
          if (!p || !from) return;
          const dx = from.x - p.clientX;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(from.y - p.clientY) * 1.5) {
            if (dx < 0) onBack();
            else onSave();
          }
        }}
        className="gl-details"
        style={{ position: "absolute", inset: 0, zIndex: 7, background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <div className="gl-dscroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <div className="gl-dhead" style={{ position: "relative", flex: "none", height: 300, background: "#050B12", overflow: "hidden" }}>
            <Poster advert={pub} radius={0} small />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,11,18,.1), rgba(5,11,18,.7))" }} />
            <button type="button" onClick={onBack} aria-label="Back to the feed" className="gl-unset gl-glass" style={{ position: "absolute", left: 16, top: 18, width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Svg d="M15 18l-6-6 6-6" size={22} stroke="#fff" width={2.2} />
            </button>
            <div className="gl-dtitle" style={{ position: "absolute", left: 18, right: 80, bottom: 16, color: "#fff" }}>
              <span data-sign="public-advert" style={{ display: "inline-flex", alignItems: "center", height: 24, padding: "0 10px", marginBottom: 8, borderRadius: 999, background: "rgba(13,27,42,.82)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.18)", fontSize: 12, fontWeight: 700 }}>
                Public advert
              </span>
              <span style={{ display: "block", fontSize: 11, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>{job.industry}</span>
              <h2 style={{ margin: "4px 0 0", fontSize: 24, lineHeight: 1.15, fontWeight: 800 }}>{job.title}</h2>
              {job.tradeNo && job.tradeNo.toLowerCase() !== pub.trade.toLowerCase() ? (
                <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600, color: "#C5D0DB" }}>
                  Norwegian: <span lang="nb">{job.tradeNo}</span>
                </p>
              ) : null}
              {job.norwegianRequired ? <span style={{ display: "inline-flex", alignItems: "center", marginTop: 6, height: 22, padding: "0 9px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 12, fontWeight: 800 }}>{t.norwegianRequired}</span> : null}
            </div>
          </div>
          <div className="gl-dbody" style={{ padding: "18px 70px 110px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
            {closed ? (
              <p role="status" style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                {t.closed}
              </p>
            ) : (
              <section className="gl-card">
                {rows
                  .filter(([, v]) => v != null && v !== "")
                  .map(([k, v, notes]) => (
                    <div key={k} className="gl-row">
                      <span style={{ color: "#5B6B7B", fontWeight: 600 }}>{k}</span>
                      <span style={{ fontWeight: 800, textAlign: "right" }}>
                        {v}
                        {notes.map((n) => (
                          <span key={n} style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#5B6B7B" }}>
                            {n}
                          </span>
                        ))}
                      </span>
                    </div>
                  ))}
              </section>
            )}
            {advert === undefined ? (
              <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#5B6B7B" }}>
                Loading the advert
              </p>
            ) : full && full.sections.length ? (
              <section>
                {full.translated ? (
                  <p style={{ margin: "0 0 10px", fontSize: 13, lineHeight: 1.45, color: "#5B6B7B" }}>
                    {t.translationNote}
                    {full.sourceUrl ? (
                      <>
                        {" "}
                        <a href={full.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, color: "#8A6D1E" }}>
                          {t.checkSource}
                        </a>
                      </>
                    ) : null}
                  </p>
                ) : null}
                <div lang={full.wordsLang} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {full.sections.map((sec) => (
                    <div key={sec.title}>
                      <h3 className="gl-h3" lang="en">
                        {sec.title}
                      </h3>
                      <div className="gl-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, fontSize: 15, lineHeight: 1.5 }}>
                        {sec.paragraphs.map((p, i) => (
                          <p key={`${i}-${p.slice(0, 24)}`} style={{ margin: 0 }}>
                            {p}
                          </p>
                        ))}
                        {sec.items.length ? (
                          <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                            {sec.items.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : advert === "missing" ? (
              // Only when the advert could not be read here: its market job page still holds it.
              <section>
                <h3 className="gl-h3">About the job</h3>
                <a href={job.href} style={{ fontSize: 15, fontWeight: 700, color: "#8A6D1E" }}>
                  Read the whole advert
                </a>
              </section>
            ) : null}
            {full?.applyUrl ? (
              <a href={full.applyUrl} target="_blank" rel="noopener noreferrer" lang="nb" onClick={() => void marketEvent(pub.id, "check_source")} style={{ alignSelf: "flex-start", fontSize: 14, fontWeight: 700, color: "#8A6D1E" }}>
                {t.applyDirect}
              </a>
            ) : null}
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: "#5B6B7B" }}>{t.jobIdFrom(pub.id)}</p>
          </div>
        </div>
        <div className="gl-drail" style={{ position: "absolute", right: 14, top: 170, zIndex: 2, display: "flex", flexDirection: "column", gap: 10, alignItems: "center", color: "#fff" }}>
          <span role="img" aria-label={`${job.views} views`} className="gl-dround">
            <svg aria-hidden="true" viewBox="0 0 24 24" style={{ width: 20, height: 20, fill: "none", stroke: "#fff", strokeWidth: 2 }}>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <small>{job.views}</small>
          </span>
          <button type="button" aria-label="Like" aria-pressed={liked} onClick={onLike} className="gl-unset gl-dround">
            <Svg d={HEART} size={20} stroke={liked ? "#FF4D6D" : "#fff"} fill={liked ? "#FF4D6D" : "none"} width={1.8} />
            <small>{likes}</small>
          </button>
          <GlimtMarketShare job={job} className="gl-unset gl-dround" trigger={<Svg d="M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4" size={20} stroke="#fff" />} />
          <button type="button" aria-label={saved ? "Saved" : "Save"} aria-pressed={saved} onClick={onSave} className="gl-unset gl-dround">
            <Svg d="M6 3h12v18l-6-4.5L6 21z" size={20} stroke="#fff" fill={saved ? "#fff" : "none"} />
          </button>
        </div>
        {closed ? null : (
          <div className="gl-dbar" style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2, padding: "12px 18px 22px", background: "linear-gradient(180deg, rgba(244,242,238,0), #F4F2EE 30%)" }}>
            <GlimtRecommend id={pub.id} advert={advert} check={check} className="gl-unset gl-btn gl-navy gl-tall" />
          </div>
        )}
      </div>
    </>
  );
}
