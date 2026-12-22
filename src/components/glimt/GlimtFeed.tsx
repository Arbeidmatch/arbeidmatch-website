"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { ApplyGateButton } from "@/components/jobs/ApplyGateButton";
import { cardImageAt, cardImageWidthFor } from "@/components/jobs/card-image";
import { JobShareButton } from "@/components/jobs/JobEngagement";
import { Dialog, marketShareUrl, RecommendButton } from "@/components/jobs/MarketJobClient";
import { SupportButton } from "@/components/support/SupportRequest";
import { SharePanel, shareFromPhone } from "@/components/jobs/share-panel";
import { LANGUAGE_LABELS } from "@/lib/job-advert-languages";
import { loadGlimtAdvert } from "@/lib/glimt/advert-action";
import { cityOptions, countryName, groupNb, jobsMatching, payInEuro, placeOf, plainOptions, POSTER_TONES, roleLabelOf, roleOptions, type GlimtAdvert, type GlimtJob, type GlimtPayFacts, type GlimtPublicAdvert } from "@/lib/glimt/feed";
import { listChipsShown, narrowToListIds, useListLink } from "@/lib/glimt/list-link";
import { loadGlimtMarketAdvert } from "@/lib/glimt/market-action";
import { GLIMT_PAY_AGREED } from "@/lib/glimt/public-advert";
import type { GlimtMarketAdvert } from "@/lib/glimt/market-advert";
import { MARKET_TEXTS } from "@/lib/market-jobs/i18n";
import { readPlace, writePlace } from "@/lib/glimt/place";
import { BUMP_FRAMES, BUMP_MS, GOLD_MS, GONE_EASING, GONE_RADIUS, MOVE_MS, TURN_EASING, TURN_MS, decideSave, goneFrames, turnFrames } from "@/lib/glimt/save-move";
import { createHintController, hintSteps, type HintController, type HintTarget } from "@/lib/glimt/tap-hints";
import { createWindowHistory } from "@/lib/glimt/window-history";
import { markVisitTold, PROFILE_NOTE, readVisitSaves, saveStep, sendProfileSaves, setVisitSaved, VISIT_MOVED_EVENT, VISIT_NOTE, visitTold, type VisitSaves } from "@/lib/glimt/visit-saves";
import { candidateSignedIn } from "@/lib/candidateSession";
import type { MarketEventKind } from "@/lib/market-jobs/types";
import {
  FIT_TAG_TEXT,
  answerPills,
  encodeCheck,
  roleResultRows,
  mightFit,
  parsePerPage,
  PER_PAGE_KEY,
  placeCards,
  saveAnswers,
  screensFor,
  type GlimtAnswers,
  type GlimtCards,
  type GlimtTrade,
  type PerPage,
  type Screen,
  type Years,
  type WorkLanguage,
} from "@/lib/glimt/rules";

/** His word, 19 December 2026: in Glimt too, a job that asks for Norwegian offers the course (the site's message form, topic Norwegian courses). */
function GlimtCourse({ id, needed }: { id: string; needed: boolean }) {
  if (!needed) return null;
  const t = MARKET_TEXTS.en;
  return (
    <section className="gl-course">
      <p>{t.courseText}</p>
      <button type="button" data-sheet="message" data-sheet-set={`about=Norwegian courses;job=${id}`}>
        {t.courseButton}
      </button>
    </section>
  );
}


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
const EYE = "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z";
const SHARE = "M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4";
const BOOKMARK = "M6 3h12v18l-6-4.5L6 21z";
const GLOBE = "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z";
const SPEECH = "M4 5h16v11H9l-5 4zM8 9h8M8 12h5";
const LOG_IN = "M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3";
const USER_PLUS = "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM19 8v6M22 11h-6";
const CALENDAR ="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4";

const REG = "https://www.arbeidmatch.no/candidate-register";
const LOGIN = "https://www.arbeidmatch.no/candidate-login";

/**
 * Apply on a job in the feed and on its details screen: the job page's apply
 * window (ApplyGateButton), with the doors the job page builds (stilling/[slug])
 * and the five-tap check carried to the registration when it was done.
 */
function GlimtApply({ job, check, tall = false, className, label = "Apply", pulse = false }: { job: GlimtJob; check: string | null; tall?: boolean; className?: string; label?: string; pulse?: boolean }) {
  const cls = `${className ?? `gl-btn gl-gold${tall ? " gl-tall" : ""}`}${pulse ? " gh-pulse" : ""}`;
  if (!job.slug) {
    return (
      <a href={`${job.href}#apply`} className={cls}>
        {label}
      </a>
    );
  }
  const next = `/candidate/apply/${job.slug}`;
  const source = `job:${job.slug}`;
  const loginHref = `${LOGIN}?${new URLSearchParams({ next, consent: "1", source }).toString()}`;
  const registerHref = `/candidate-register?${new URLSearchParams({ source, next, ...(check ? { check } : {}) }).toString()}`;
  return <ApplyGateButton loginHref={loginHref} registerHref={registerHref} slug={job.slug} jobTitle={job.title} label={label} className={`gl-unset ${cls}`} />;
}

/** The mockup's motion and the shared pieces of the feed (Main.dc.html helmet). */
/** A phone taps and swipes, a computer clicks and scrolls: one of the two wordings is shown. */
const W = ({ ph, pc }: { ph: string; pc: string }) => (
  <>
    <span className="gl-ph">{ph}</span>
    <span className="gl-pc">{pc}</span>
  </>
);

export const GLIMT_CSS = `
/* A phone says tap and swipe; the computer feed (ORDER 857) is drawn by its own pieces below. */
.glimt .gl-pc{display:none}
/* ORDER 858, his words of 8 December 2026: "vezi ca nu este ce am aprobat pe mobil". A job on a phone
   as boards PhoneOwn and PhoneRecruit draw it (mockups/glimt-desktop-2026-12-08): the picture a
   rounded card 20 px from each side, covering it; the round buttons 46 px beside its lower edge;
   the lines in the board's sizes; Apply and Details 160 x 44 side by side, never to the edges.
   Phone only: a computer has its own layout (ORDER 857). A video job has no phone board and keeps its layout. */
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
.glimt .gl-slide{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.glimt .gl-slide :is(input,textarea,[contenteditable]){-webkit-user-select:text;user-select:text}
.glimt .gl-unset{all:unset;cursor:pointer;box-sizing:border-box}
.glimt .gl-chip{position:relative}
.glimt .gl-chip::after{content:"";position:absolute;left:-2px;right:-2px;top:-6px;bottom:-6px}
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
.glimt .gl-dround{all:unset;cursor:pointer;box-sizing:border-box;width:44px;height:56px;flex:none;border-radius:22px;background:rgba(13,27,42,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px 0;color:#fff}
.glimt .gl-dround small{font-size:11px;font-weight:700}
.glimt .gl-btn.gl-tell{flex:none;width:160px;height:44px;border-radius:14px;font-size:15px}
.glimt .gl-beta{all:unset;cursor:pointer;box-sizing:border-box;flex:none;height:20px;padding:0 8px;border-radius:999px;background:#E2C472;color:#0D1B2A;font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;display:flex;align-items:center;position:relative}
.glimt .gl-beta::before{content:"";position:absolute;inset:-12px -6px}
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
@keyframes glNote{0%{opacity:0}100%{opacity:1}}
.glimt .gl-note{animation:glNote .25s ease-out}
.glimt [data-gl-save].gl-flash .gl-rb{background:#E2C472 !important}
.glimt [data-gl-save].gl-flash:not(.gl-railbtn){background:#E2C472 !important}
.glimt [data-gl-save].gl-flash svg{stroke:#0D1B2A !important}
.glimt .gl-nudge{animation:glNudge 1.8s ease-in-out infinite}
.glimt .gl-story{animation:glBar 6s linear both}
.glimt .gl-fact{animation:glFact .5s cubic-bezier(.2,.8,.2,1) both}
.glimt .gl-we{transform-origin:left center;animation:glWeGlow 2.4s ease-in-out infinite}
.glimt .gl-we i{position:absolute;top:0;bottom:0;left:-60%;width:45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);transform:skewX(-18deg);animation:glWeSweep 2.4s ease-in-out infinite}
@keyframes glWeSweep{0%,55%{left:-60%}100%{left:130%}}
@keyframes glWeGlow{0%,100%{box-shadow:0 0 0 2px rgba(13,27,42,.85),0 0 10px rgba(226,196,114,.45);transform:scale(1)}55%{box-shadow:0 0 0 2px rgba(13,27,42,.85),0 0 30px rgba(246,231,174,.95);transform:scale(1.05)}}
/* ORDER 857 (after the shared rules, so its sizes win over gl-btn and gl-unset): Glimt on a computer, as the boards of 8 December 2026 draw it (mockups/glimt-desktop-2026-12-08,
   shots at 1440 x 900). His words that day: "nu ma face butoanele cat tot ecranul". Every size is the board's;
   above 1440 the screen keeps them and centres, never stretches. The left rail is 72 px, 272 px with its names
   when the mouse or the keyboard is on it, and the screen moves right so nothing is covered (board Menu). */
.glimt .gd-rail{transition:width .22s ease,background .22s ease}
.glimt .gd-rail a,.glimt .gd-rail button{outline-offset:-2px}
.glimt .gd-rail .gd-name{opacity:0;transition:opacity .15s;white-space:nowrap}
.glimt[data-rail="open"] .gd-rail{width:272px !important;background:rgba(5,11,18,.86) !important}
.glimt[data-rail="open"] .gd-rail .gd-name{opacity:1}
.glimt .gd-shift{transition:left .22s ease}
.glimt .gd-stage{left:176px;right:112px;gap:56px;--gd-pic:min(560px,max(240px,min(calc(100vh - 340px),calc(100vw - 748px))))}
.glimt[data-rail="open"] .gd-stage{left:312px;right:104px;gap:44px;--gd-pic:min(440px,max(240px,min(calc(100vh - 460px),calc(100vw - 852px))))}
.glimt .gd-head{left:104px}
.glimt[data-rail="open"] .gd-head{left:304px}
.glimt .gd-foot{left:72px}
.glimt[data-rail="open"] .gd-foot{left:272px}
.glimt .gd-grid{left:112px}
.glimt[data-rail="open"] .gd-grid{left:312px}
.glimt .gd-cardl{left:236px}
.glimt[data-rail="open"] .gd-cardl{left:436px}
.glimt .gd-storyl{left:200px}
.glimt[data-rail="open"] .gd-storyl{left:400px}
.glimt .gd-endl{left:72px}
.glimt[data-rail="open"] .gd-endl{left:272px}
.glimt .gd-pic2{width:min(280px,max(200px,calc(100vh - 620px)));height:min(280px,max(200px,calc(100vh - 620px)))}
.glimt .gd-pic4{width:min(200px,max(160px,calc(50vh - 250px)));height:min(200px,max(160px,calc(50vh - 250px)))}
.glimt .gd-grid [data-sign]{white-space:nowrap}
.glimt .gd-round{display:flex;flex-direction:column;align-items:center;gap:3px;color:#fff}
.glimt .gd-round>span:first-child{width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 1.5px rgba(226,196,114,.55)}
.glimt .gd-round>span:last-child{font-size:13px;font-weight:700}
.glimt .gd-mini{height:44px;display:flex;align-items:center;gap:5px;font-size:13px;font-weight:700;color:#fff}
.glimt .gd-btn{width:160px;height:44px;border-radius:14px;font-size:16px;flex:0 1 160px;min-width:0}
.glimt .gd-apply{flex:none;width:220px;height:44px;border-radius:14px;font-size:16px;box-shadow:0 10px 26px rgba(201,168,76,.35)}
.glimt .gd-arrow{width:48px;height:48px;border-radius:999px;background:rgba(13,27,42,.45);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
.glimt .gd-arrow[aria-disabled="true"]{opacity:.35;cursor:default}
.glimt .gd-pill{height:44px;padding:0 14px 0 12px;border-radius:999px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;color:#fff}
.glimt .gd-sec{background:#fff;border-radius:20px;box-shadow:0 0 0 1px rgba(13,27,42,.06);padding:18px}
.glimt .gd-sec h2{margin:0 0 10px;font-size:17px;font-weight:800}
.glimt .gd-row{padding:9px 0;border-bottom:1px solid #EEF1F4}
.glimt .gd-row:last-child{border-bottom:0}
.glimt .gd-row>div:first-child{font-size:12px;color:#5B6B7B}
.glimt .gd-row>div:nth-child(2){font-size:16px;font-weight:800;line-height:1.3}
.glimt .gd-prose{font-size:14px;line-height:1.55;color:#2A3A4A}
.glimt .gd-prose p{margin:0 0 10px}
.glimt .gd-cols>*{min-height:0}
.glimt .gd-dlg{scrollbar-width:thin}
/* ORDER 958 (board glimt-tap-hint-2026-12-10): the three arrows are gold round buttons, a finger shows
   once a day that they can be pressed, Apply and Recommend me pulse. The press area stays 44 x 44. */
.glimt .gh-ar{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border-radius:50%;background:rgba(226,196,114,.2);box-shadow:inset 0 0 0 1.5px #E2C472;vertical-align:middle}
.glimt .gh-ar::after{content:"";position:absolute;inset:-10px}
.glimt .gh-rp{position:absolute;inset:-3px;border-radius:50%;border:2px solid #E2C472;opacity:0;pointer-events:none;animation:ghRing 3.2s 1 both}
.glimt .gh-fg{position:absolute;left:8px;top:10px;width:36px;height:36px;opacity:0;pointer-events:none;transform-origin:8px 2px;z-index:6;filter:drop-shadow(0 4px 10px rgba(0,0,0,.6));animation:ghFinger 3.2s 1 both}
.glimt .gh-ov{position:absolute;pointer-events:none;z-index:6}
.glimt .gh-acts,.glimt .gl-acts{position:relative}
.glimt .gh-pulse{animation:ghPulse 2.4s ease-in-out infinite}
.glimt .gh-foot{transition:opacity .7s}
@keyframes ghFinger{0%{opacity:0;transform:translate(16px,20px)}15.15%{opacity:1}36.35%{transform:translate(0,0)}48.5%{transform:translate(0,0) scale(.86)}60.6%{transform:translate(0,0) scale(1)}87.9%{opacity:1;transform:translate(0,0)}100%{opacity:0;transform:translate(16px,20px)}}
@keyframes ghRing{0%,45.45%{opacity:0;transform:scale(1)}51.5%{opacity:.9;transform:scale(1)}90.9%,100%{opacity:0;transform:scale(1.9)}}
@keyframes ghPulse{0%,100%{box-shadow:0 0 0 0 rgba(226,196,114,.5)}55%{box-shadow:0 0 0 9px rgba(226,196,114,0)}}
@media (prefers-reduced-motion: reduce){.glimt *{animation:none!important}.glimt .gl-we i{display:none}.glimt .gh-foot{opacity:1!important}}
/* Sharper, deeper finish (approved 19.12.2026): same navy and gold, only light, edge and depth. */
.glimt .gl-course{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:18px;background:linear-gradient(180deg,#1E3550,#132538);box-shadow:inset 0 0 0 1px rgba(226,196,114,.45)}
.glimt .gl-course p{margin:0;font-size:15px;line-height:1.45;color:#fff}
.glimt .gl-course button{align-self:flex-start;min-height:44px;padding:0 18px;border-radius:14px;border:1px solid #7A5F1C;background:linear-gradient(180deg,#F0D78F,#E2C472 45%,#C9A84C);color:#0D1B2A;font-weight:800;font-size:15px;cursor:pointer}
.glimt{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}
.glimt .gl-title{letter-spacing:-.015em;text-shadow:0 1px 0 rgba(0,0,0,.55),0 2px 10px rgba(0,0,0,.45)}
.glimt .gl-pay{text-shadow:0 1px 0 rgba(60,40,0,.6),0 0 18px rgba(226,196,114,.18)}
.glimt .gl-cat{text-shadow:0 1px 0 rgba(0,0,0,.6)}
.glimt .gl-photo .gl-pic{box-shadow:0 0 0 1px rgba(255,255,255,.14),0 18px 40px -12px rgba(0,0,0,.85),0 4px 10px rgba(0,0,0,.5) !important}
.glimt .gl-img{filter:contrast(1.06) saturate(1.06)}
.glimt .gl-btn.gl-gold{background:linear-gradient(180deg,#F0D78F 0%,#E2C472 45%,#C9A84C 100%) !important;color:#0D1B2A !important;border:1.5px solid #7A5F1C !important;box-shadow:inset 0 2px 0 rgba(255,248,220,.75),inset 0 -3px 0 rgba(122,95,28,.55),0 4px 0 #6B5218,0 10px 22px -6px rgba(0,0,0,.7) !important;text-shadow:0 1px 0 rgba(255,240,200,.6);transform:translateY(-2px)}
.glimt .gl-btn.gl-gold:active{transform:translateY(1px);box-shadow:inset 0 2px 0 rgba(255,248,220,.6),0 1px 0 #6B5218 !important}
.glimt .gl-btn.gl-ghost{background:linear-gradient(180deg,#1E3550 0%,#132538 100%) !important;border:1.5px solid rgba(226,196,114,.55) !important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.16),inset 0 -2px 0 rgba(0,0,0,.35),0 4px 0 #08121D,0 10px 22px -6px rgba(0,0,0,.7) !important;text-shadow:0 1px 0 rgba(0,0,0,.6);transform:translateY(-2px)}
.glimt .gl-btn.gl-ghost:active{transform:translateY(1px);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.12),0 1px 0 #08121D !important}
.glimt :not(.gl-flash) > .gl-rb.gl-rb{background:radial-gradient(120% 120% at 50% 12%,#25466A 0%,#14283D 58%,#0A1724 100%) !important;filter:drop-shadow(0 6px 8px rgba(0,0,0,.6))}
.glimt .gl-rb svg{filter:drop-shadow(0 1px 0 rgba(0,0,0,.7))}
.glimt .gl-rl{text-shadow:0 1px 0 rgba(0,0,0,.8)}
.glimt .gl-ph svg,.glimt .gl-line svg{filter:drop-shadow(0 1px 0 rgba(0,0,0,.6))}
`;
const LAST_VISIT_KEY = "am.glimt.lastVisit";
/** Where the computer layout starts: the width above which the phone feed is no longer used (GlimtGate's PHONE). */
const COMPUTER = "(min-width: 761px)";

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

const FINGER = "M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15V4a2 2 0 0 1 4 0v5.5V9a2 2 0 0 1 4 0v1a2 2 0 0 1 3 1z";

/** The finger of the tap hint: a navy hand with a white outline, pointing down-left at what it presses. */
function FingerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={36} height={36} fill="#0D1B2A" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d={FINGER} />
    </svg>
  );
}

/**
 * ORDER 958: the round gold button that says "more choices here" (category, role, city). It is a drawing
 * inside the button that opens the picker; its ::after makes the press area 44 x 44. While the finger
 * taps it (`active`), the finger and the ring are drawn inside it, once, for one 3.2 second step.
 */
export function HintArrow({ active = false, style }: { active?: boolean; style?: CSSProperties }) {
  return (
    <span className="gh-ar" aria-hidden="true" style={style}>
      <Svg d={CHEVRON} size={13} width={3} />
      {active ? (
        <>
          <span className="gh-rp" />
          <span className="gh-fg">
            <FingerIcon />
          </span>
        </>
      ) : null}
    </span>
  );
}

/** The finger over a whole button (Recommend me, Details): placed on the button's own box, never in its way. */
function HintOverlay({ find }: { find: () => HTMLElement | null }) {
  const [box, setBox] = useState<{ l: number; t: number; w: number; h: number } | null>(null);
  useEffect(() => {
    const el = find();
    if (el) setBox({ l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    // The button does not move while its own 3.2 second step runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!box) return null;
  return (
    <span className="gh-ov" aria-hidden="true" style={{ left: box.l, top: box.t, width: box.w, height: box.h }}>
      <span className="gh-rp" style={{ borderRadius: 16 }} />
      <span className="gh-fg" style={{ left: box.w / 2 - 4, top: box.h / 2 - 2 }}>
        <FingerIcon />
      </span>
    </span>
  );
}

/** Details, with the finger over it while the tap hint is at this button. */
function HintDetails({ onClick, className, finger }: { onClick: () => void; className: string; finger: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={ref} type="button" onClick={onClick} className={className}>
        Details
      </button>
      {finger ? <HintOverlay find={() => ref.current} /> : null}
    </>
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
/** The poster's trade size on a computer, in hundredths of its width: as drawn, smaller only so its longest word fits. */
export function deskTradeSize(trade: string): number {
  const word = Math.max(1, ...trade.split(/\s+/).map((w) => w.length));
  const size = Math.min(trade.length > 12 ? 12 : 16.5, 145 / word);
  return Math.round(size * 10) / 10;
}

/** One picker option: what is shown, the value the filter holds, and how many jobs carry it. */



export function Poster({ advert, radius = 22, small = false, desk = false }: { advert: GlimtPublicAdvert; radius?: number; small?: boolean; desk?: boolean }) {
  const tone = POSTER_TONES[advert.tone];
  const long = advert.trade.length > 12;
  return (
    <div className="gl-poster" style={{ position: "relative", width: "100%", height: "100%", borderRadius: radius, overflow: "hidden", background: `radial-gradient(90% 70% at 80% 18%, ${tone.glow} 0%, ${tone.ground} 70%), ${tone.ground}`, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.14)", containerType: desk ? "inline-size" : undefined }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: STRIPES }} />
      {small ? null : desk ? (
        // Boards Mix and MixOne: the same words at the poster's own scale (34 px on 200, 92 px on 560).
        <div style={{ position: "absolute", left: "7cqw", right: "6cqw", bottom: "7cqw", display: "flex", flexDirection: "column", gap: "3.3cqw" }}>
          <span style={{ fontSize: `${deskTradeSize(advert.trade)}cqw`, lineHeight: 1, fontWeight: 800, letterSpacing: "-.03em", color: "#fff" }}>{advert.trade}</span>
          {advert.place ? <span style={{ fontSize: "5.3cqw", fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", color: "rgba(255,255,255,.8)" }}>{advert.place}</span> : null}
        </div>
      ) : (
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
  // ORDER 1067: a thumbnail asks for the small copy of the picture, not the one the big card draws.
  const src = cardImageAt(job.photo, cardImageWidthFor(size * (typeof window === "undefined" ? 1 : window.devicePixelRatio || 1)));
  return <img src={src} alt="" style={{ flex: "none", width: size, height: size, borderRadius: Math.round(size / 4.4), objectFit: "cover" }} />;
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
function GlimtRecommend({ id, advert, check, className: base, pulse = false, finger = false }: { id: string; advert: GlimtMarketAdvert | "missing" | undefined; check: string | null; className: string; pulse?: boolean; finger?: boolean }) {
  const className = `${base}${pulse ? " gh-pulse" : ""}`;
  const box = useRef<HTMLSpanElement>(null);
  const lone = useRef<HTMLButtonElement>(null);
  const pressed = useRef(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!pressed.current || advert === undefined) return;
    pressed.current = false;
    box.current?.querySelector("button")?.click();
  }, [advert]);
  const hand = finger ? <HintOverlay find={() => lone.current ?? box.current?.querySelector("button") ?? null} /> : null;
  if (advert === undefined) {
    return (
      <>
        <button ref={lone} type="button" className={className} aria-busy={waiting} onClick={() => ((pressed.current = true), setWaiting(true))}>
          Recommend me
        </button>
        {hand}
      </>
    );
  }
  return (
    <>
      <span ref={box} className="ams" style={{ display: "contents" }}>
        <RecommendButton id={id} fit={advert === "missing" ? [] : advert.fit} check={check} className={className} label="Recommend me" />
      </span>
      {hand}
    </>
  );
}

/** Share on a public advert: the market job page's four places, counted as its Send (once a visit). */
function GlimtMarketShare({ job, className, trigger, onCounted }: { job: GlimtJob; className: string; trigger: ReactNode; onCounted?: () => void }) {
  const [open, setOpen] = useState(false);
  const [afterPhone, setAfterPhone] = useState(false);
  const sent = useRef(false);
  const t = MARKET_TEXTS.en;
  const id = job.advert?.id ?? job.id;
  const share = { title: job.title, url: marketShareUrl(id, "en"), place: job.city, pay: job.pay, lang: "en" as const };
  const countSend = () => {
    if (sent.current) return;
    sent.current = true;
    void marketEvent(id, "send").then((ok) => ok && onCounted?.());
  };
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={async () => {
          // On a phone: the phone's own share sheet. Our window only where there is none.
          const result = await shareFromPhone(share);
          if (result === "shared") {
            countSend();
            // Back from the sheet: the first comment waits in our window.
            setAfterPhone(true);
            setOpen(true);
          }
          if (result === "unavailable") {
            setAfterPhone(false);
            setOpen(true);
          }
        }}
        aria-haspopup="dialog"
        aria-label={t.send}
      >
        {trigger}
      </button>
      <span className="ams" style={{ display: "contents" }}>
        <Dialog open={open} onClose={() => setOpen(false)} title={t.sendTitle}>
          {afterPhone ? null : <p>{t.sendLead}</p>}
          {open ? <SharePanel job={share} onShare={countSend} afterPhone={afterPhone} /> : null}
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

/**
 * ORDER 951: where the job's body starts on a phone. 74 px is the top bar; the chips band (the row of
 * chosen filters with the 12 px the header leaves above it) is `chipsH` tall when any chip is shown,
 * and the photo starts 8 px under it, so it never goes under a chip however many there are.
 */
export function phoneContentTop(chipsH: number): number {
  return chipsH > 0 ? 74 + chipsH + 8 : 74;
}

/** The lines the chips band may use before the rest folds into one "+N" chip. */
export const CHIP_LINES = 2;

/**
 * ORDER 951: how many of the chips (their measured widths, in order) are drawn in at most CHIP_LINES
 * lines of `avail` px with `gap` between them; when some do not fit, the last line keeps room for a
 * "+N" chip `plusW` wide. Returns the count drawn (all of them when everything fits).
 */
export function chipsThatFit(widths: number[], avail: number, gap: number, plusW: number, lines = CHIP_LINES): number {
  const place = (list: number[]) => {
    let line = 1;
    let used = 0;
    for (const w of list) {
      const need = used === 0 ? w : used + gap + w;
      if (need <= avail || used === 0) used = need;
      else (line += 1, (used = w));
    }
    return line;
  };
  if (place(widths) <= lines) return widths.length;
  for (let k = widths.length - 1; k >= 0; k--) if (place([...widths.slice(0, k), plusW]) <= lines) return k;
  return 0;
}

/** Returns "close" when a drag should dismiss a bottom sheet, "snap" when it should spring back. */
export function sheetDragDecision(dy: number, velocity: number, height: number): "close" | "snap" {
  return dy > height / 3 || velocity > 0.5 ? "close" : "snap";
}

/** Returns true when a touch starting at `target` inside a scroll list that is not at top should block a sheet drag. */
export function isListScrollBlocked(target: Element, listEl: Element | null): boolean {
  return !!(listEl && listEl.contains(target) && (listEl as HTMLElement).scrollTop > 0);
}

/**
 * ORDER 1024: a phone bottom sheet with drag-to-close behaviour. A finger dragging down from
 * anywhere on the sheet moves it; releasing past a third of its height (or with a quick flick)
 * calls onClose with a slide-out animation. A short drag springs back. A drag that starts inside
 * a [data-sheet-scroll] element that is not at its top is left to native scroll instead.
 * prefers-reduced-motion: the sheet closes instantly, without the slide.
 */
function BottomSheet({ onClose, label, children, z = 6 }: { onClose: () => void; label: string; children: ReactNode; z?: number }) {
  const sheetEl = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y0: number; t0: number; blocked: boolean } | null>(null);

  useEffect(() => {
    const el = sheetEl.current;
    if (!el) return;
    const node: HTMLDivElement = el;
    function onMove(e: TouchEvent) {
      if (!drag.current || drag.current.blocked) return;
      const dy = e.touches[0].clientY - drag.current.y0;
      if (dy <= 0) return;
      e.preventDefault();
      node.style.transform = `translateY(${dy}px)`;
      node.style.transition = "none";
    }
    node.addEventListener("touchmove", onMove, { passive: false });
    return () => node.removeEventListener("touchmove", onMove);
  }, []);

  return (
    <>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, zIndex: z - 1, background: "rgba(5,11,18,.5)" }} />
      <div
        ref={sheetEl}
        role="dialog"
        aria-label={label}
        aria-modal="true"
        className="gl-sheet"
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: z, padding: "12px 18px 26px", borderRadius: "28px 28px 0 0", background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", gap: 12, maxHeight: "88%", overflowY: "auto" }}
        onTouchStart={(e) => {
          const target = e.target as Element;
          const list = sheetEl.current?.querySelector<HTMLElement>("[data-sheet-scroll]") ?? null;
          drag.current = {
            y0: e.touches[0].clientY,
            t0: Date.now(),
            blocked: (sheetEl.current?.scrollTop ?? 0) > 0 || isListScrollBlocked(target, list),
          };
        }}
        onTouchEnd={(e) => {
          const d = drag.current;
          const el = sheetEl.current;
          drag.current = null;
          if (!d || d.blocked || !el) return;
          const dy = e.changedTouches[0].clientY - d.y0;
          const velocity = dy / Math.max(1, Date.now() - d.t0);
          const h = el.offsetHeight;
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (sheetDragDecision(dy, velocity, h) === "close") {
            if (reduced) {
              el.style.transform = "";
              onClose();
            } else {
              el.style.transition = "transform .25s ease-in";
              el.style.transform = `translateY(${h}px)`;
              window.setTimeout(onClose, 240);
            }
          } else {
            el.style.transition = "transform .3s cubic-bezier(.34,1.56,.64,1)";
            el.style.transform = "";
          }
        }}
        onTouchCancel={() => {
          const el = sheetEl.current;
          drag.current = null;
          if (el) {
            el.style.transition = "transform .3s cubic-bezier(.34,1.56,.64,1)";
            el.style.transform = "";
          }
        }}
      >
        {/* Drag handle: 44 px touch target that shows as the 40x5 grey pill */}
        <div
          aria-hidden="true"
          style={{ alignSelf: "center", display: "flex", alignItems: "center", justifyContent: "center", width: 40, height: 44, marginTop: -20, marginBottom: -20 }}
        >
          <div style={{ width: 40, height: 5, borderRadius: 5, background: "#CFD5DC" }} />
        </div>
        {children}
      </div>
    </>
  );
}

type Pt = { x: number; y: number };

/**
 * ORDER 957: what a finger's path on the phone feed means sideways. A start within 24 px of the
 * left edge is the browser's own back swipe and is left alone; otherwise a sideways move of more
 * than 50 px that is at least 1.5 times its vertical part is a side swipe: to the right opens
 * Details, to the left saves.
 */
export function sideSwipe(start: Pt, end: Pt): "details" | "save" | null {
  if (start.x < 24) return null;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dx) <= 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx > 0 ? "details" : "save";
}

type TouchLike = { touches: ArrayLike<{ clientX: number; clientY: number }>; changedTouches: ArrayLike<{ clientX: number; clientY: number }> };

/**
 * ORDER 957: the touch handlers of the side swipe, shared by the feed and the round buttons over
 * it (a swipe to the left naturally starts on them). The direction is decided once the finger has
 * moved 12 px; a vertical start stays the feed's scroll. The last point seen is kept, so a gesture
 * the browser cancels still counts by how far it moved.
 */
export function sideSwipeHandlers(onSide: (s: "details" | "save") => void) {
  let g: { from: Pt; at: Pt; axis: "x" | "y" | null } | null = null;
  const point = (l: TouchLike["touches"]): Pt | null => (l[0] ? { x: l[0].clientX, y: l[0].clientY } : null);
  const finish = (to: Pt | null) => {
    const d = g;
    g = null;
    if (!d || d.axis === "y") return;
    const s = sideSwipe(d.from, to ?? d.at);
    if (s) onSide(s);
  };
  return {
    onTouchStart: (e: TouchLike) => {
      const p = e.touches.length === 1 ? point(e.touches) : null;
      g = p ? { from: p, at: p, axis: null } : null;
    },
    onTouchMove: (e: TouchLike) => {
      const p = point(e.touches);
      if (!g || !p) return;
      g.at = p;
      const dx = Math.abs(p.x - g.from.x);
      const dy = Math.abs(p.y - g.from.y);
      if (!g.axis && Math.max(dx, dy) >= 12) g.axis = dx > dy ? "x" : "y";
    },
    onTouchEnd: (e: TouchLike) => finish(point(e.changedTouches)),
    onTouchCancel: () => finish(null),
  };
}

/** ORDER 961: the small Beta badge beside the name Glimt; it opens the window that says what beta means. */
export function GlimtBetaBadge({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} aria-label="Glimt is in beta. What does that mean?" aria-haspopup="dialog" className="gl-beta">
      Beta
    </button>
  );
}

export const GLIMT_BETA_HEADING = "Glimt is in beta";
export const GLIMT_BETA_TEXT = "Glimt is new and still being built. If something does not work as it should, tell support and we fix it.";

/** The words of the beta window: Close, and the site's own support request (it collects nothing here). */
export function GlimtBetaBody({ onClose }: { onClose: () => void }) {
  return (
    <>
      <span style={{ alignSelf: "flex-start", height: 20, padding: "0 8px", borderRadius: 999, background: "#E2C472", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", display: "flex", alignItems: "center" }}>BETA</span>
      <h2 style={{ margin: 0, fontSize: 20, lineHeight: 1.2, fontWeight: 800 }}>{GLIMT_BETA_HEADING}</h2>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#3B4A5A" }}>{GLIMT_BETA_TEXT}</p>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 6 }}>
        <button type="button" onClick={onClose} className="gl-unset" style={{ width: 160, height: 44, borderRadius: 14, boxShadow: "inset 0 0 0 1px #0D1B2A", background: "#fff", fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
          Close
        </button>
        <SupportButton lang="en" showIcon={false} className="gl-btn gl-gold gl-tell">
          Tell support
        </SupportButton>
      </div>
    </>
  );
}


export function GlimtFeed({ jobs: allJobs, cards, trades, pay, signInHref, onClose }: Props) {
  // ORDER 955: with a choice or a search active in the job list, the feed's base is exactly the jobs the list leaves,
  // in its order; everything below (Glimt's own filters, the counts, the counter, the screens) works from that base.
  const link = useListLink();
  const jobs = useMemo(() => narrowToListIds(allJobs, link), [allJobs, link]);
  const feedRef = useRef<HTMLDivElement>(null);
  // ORDER 960: a saved job's movement is running (about 0.7 s); the feed takes no press or swipe meanwhile.
  const movingRef = useRef(false);
  const moveEnd = useRef<(() => void) | null>(null);
  const goldTimer = useRef<number | undefined>(undefined);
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
  // ORDER 955: the computer's Filters list, anchored under its button in the job frame.
  const [deskFilters, setDeskFilters] = useState(false);
  // ORDER 951: the chips band's measured height, and the measured width of each chip (the phone header).
  const chipsRef = useRef<HTMLDivElement | null>(null);
  const chipSizeRef = useRef<HTMLDivElement | null>(null);
  const [chipsH, setChipsH] = useState(0);
  const [chipWidths, setChipWidths] = useState<number[]>([]);
  // ORDER 952: the place kept for this tab's visit (job and filters), read once before anything draws.
  const [place] = useState(() => (typeof window === "undefined" ? null : readPlace(jobs)));
  const [filter, setFilter] = useState<{ city: string | null; role: string | null; industry: string | null }>(() => place?.filter ?? { city: null, role: null, industry: null });
  const [qp, setQp] = useState<"city" | "role" | "industry" | null>(null);
  const [qpSearch, setQpSearch] = useState("");
  const [lock, setLock] = useState(0);
  const [done, setDone] = useState<Record<string, true>>({});
  const [page, setPage] = useState(0);
  const [count, setCount] = useState<number | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  // ORDER 962: the trade key of the advert whose Check the minimum opened the pay window; null for Check my pay.
  const [payTrade, setPayTrade] = useState<string | null>(null);
  const [details, setDetails] = useState<GlimtJob | null>(null);
  // ORDER 860: the public adverts read in this visit (questions, facts, text) and the ones kept with Save.
  const [adverts, setAdverts] = useState<Record<string, GlimtMarketAdvert | "missing">>(() => Object.fromEntries(MARKET_ADVERTS));
  // ORDER 959: the jobs saved in this tab's visit (sessionStorage, own jobs and adverts apart), our own jobs a
  // signed-in candidate saved to the profile here, and the short message in the centre of the photo.
  const [visitSaves, setVisitSaves] = useState<VisitSaves>(() => readVisitSaves());
  const [onProfile, setOnProfile] = useState<Record<string, true>>({});
  const [signedIn, setSignedIn] = useState(false);
  const [note, setNote] = useState<{ text: string; n: number } | null>(null);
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
  // ORDER 857: a computer (wider than 760 px) gets the layout of the boards of 8 December; a phone keeps its own.
  const [wide, setWide] = useState(() => typeof window !== "undefined" && Boolean(window.matchMedia?.(COMPUTER).matches));
  // Per page 1, 2 or 4, kept on the device like the view choice (board Two: "ramane tinuta minte").
  const [perPage, setPerPageState] = useState<PerPage>(() => {
    try {
      return parsePerPage(place?.perPage ?? window.localStorage.getItem(PER_PAGE_KEY));
    } catch {
      return 1;
    }
  });
  const [railOpen, setRailOpen] = useState(false);
  // ORDER 961: the window the Beta badge beside the name opens.
  const [betaOpen, setBetaOpen] = useState(false);

  // ORDER 952: every window over the feed is one step in the browser's history, so the phone's Back closes
  // the window and leaves the visitor on the same job with the same filters.
  const closers = useRef<Record<string, () => void>>({});
  closers.current = {
    details: () => setDetails(null),
    filters: () => setFiltersOpen(false),
    picker: () => (setQp(null), setQpSearch("")),
    save: () => setAskSave(false),
    quiz: () => setQuiz(null),
    pay: () => (setPayOpen(false), setPayTrade(null)),
    beta: () => setBetaOpen(false),
  };
  const windows = useRef<ReturnType<typeof createWindowHistory> | null>(null);
  useEffect(() => {
    const w = (windows.current ??= createWindowHistory(window.history, (id) => closers.current[id]?.()));
    const onPop = () => w.popstate();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openWindows = [details && "details", filtersOpen && "filters", qp && "picker", askSave && "save", quiz && "quiz", payOpen && "pay", betaOpen && "beta"].filter(Boolean).join(",");
  useEffect(() => {
    windows.current?.sync(openWindows ? openWindows.split(",") : []);
  }, [openWindows]);

  // ORDER 959: a signed-in candidate's Save of our own job goes to the profile; anything but RecOS's clear yes is a visitor.
  useEffect(() => {
    let gone = false;
    void candidateSignedIn().then((yes) => {
      if (!gone) setSignedIn(yes);
    });
    return () => {
      gone = true;
    };
  }, []);

  // ORDER 959: jobs of the visit moved into the profile while Glimt is open are now saved there.
  useEffect(() => {
    const onMoved = (e: Event) => {
      const ids = (e as CustomEvent<string[]>).detail ?? [];
      setVisitSaves(readVisitSaves());
      setOnProfile((p) => ({ ...p, ...Object.fromEntries(ids.map((id) => [id, true as const])) }));
    };
    window.addEventListener(VISIT_MOVED_EVENT, onMoved);
    return () => window.removeEventListener(VISIT_MOVED_EVENT, onMoved);
  }, []);

  // This visit's start is kept for the next one.
  useEffect(() => {
    try {
      window.localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
    } catch {
      // Without storage every job is simply not marked New.
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia?.(COMPUTER);
    if (!mq) return;
    const on = () => {
      setWide(mq.matches);
      // The screens are cut differently on a computer: the feed starts again at its top.
      setIndex(0);
      feedRef.current?.scrollTo({ top: 0 });
    };
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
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

  const fitKeep = useCallback((j: GlimtJob) => !fitOnly || !fitAns || (j.fit != null && mightFit(fitAns, j.fit)), [fitOnly, fitAns]);
  const shown = useMemo(() => jobsMatching(jobs, filter, null, fitKeep), [jobs, filter, fitKeep]);
  const slots = useMemo(() => placeCards(shown.length, cards, true), [shown.length, cards]);
  // The screens the feed scrolls through: on a phone one per slot, on a computer as Per page groups them.
  const screens: Screen[] = useMemo(() => screensFor(slots, shown.map((j) => Boolean(j.video)), wide ? perPage : 1), [slots, shown, wide, perPage]);
  const slotKey = (s: Screen, i: number) => (s.kind === "jobs" ? `j-${s.items.map((k) => shown[k]?.id).join("-")}` : `${s.kind}-${i}`);
  const jobsIn = (s: Screen | undefined) => (s?.kind === "jobs" ? s.items.map((k) => shown[k]).filter((j): j is GlimtJob => Boolean(j)) : []);
  const jobsBefore = (i: number) => screens.slice(0, i).reduce((n, s) => n + (s.kind === "jobs" ? s.items.length : 0), 0);

  // Step 7: one beacon when the visit ends, never during it.
  const visit = useRef({ jobs: 0, cards: 0, stop: 0 });
  useEffect(() => {
    visit.current = { jobs: Object.keys(seen).length, cards: cardsSeen, stop: screens.slice(0, index + 1).reduce((n, s) => n + (s.kind === "jobs" ? s.items.length : 0), 0) };
  }, [seen, cardsSeen, screens, index]);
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

  // ORDER 952: open on the kept job once the feed is drawn, then keep the place current.
  const [placed, setPlaced] = useState(false);
  useEffect(() => {
    if (placed) return;
    const el = feedRef.current;
    if (place && el) {
      const at = screens.findIndex((s) => s.kind === "jobs" && s.items.some((k) => shown[k]?.id === place.jobId));
      if (at > 0) {
        setIndex(at);
        el.scrollTo({ top: at * (el.clientHeight || height || 1) });
      }
    }
    if (el || !place) setPlaced(true);
  }, [placed, place, screens, shown, height]);
  const currentJobId = useMemo(() => {
    for (let i = Math.min(index, screens.length - 1); i >= 0; i -= 1) {
      const s = screens[i];
      if (s?.kind === "jobs" && s.items.length) return shown[s.items[0]]?.id ?? null;
    }
    return null;
  }, [index, screens, shown]);
  useEffect(() => {
    if (!placed || !currentJobId) return;
    writePlace({ jobId: currentJobId, filter, perPage });
  }, [placed, currentJobId, filter, perPage]);

  const timers = useRef<{ lock?: number; page?: number; count?: number }>({});
  // ORDER 962: under the pay line of a public advert that names no pay, in a construction trade, only where the pay check answers.
  const minimumLink = (j: GlimtJob) => {
    const key = j.fit?.trade_key ?? null;
    if (!pay.live || !j.advert || j.advert.payStated || !key || pay.trades[key]?.building !== true) return null;
    return (
      <button type="button" onClick={() => (window.clearInterval(timers.current.page), setPayTrade(key), setPayOpen(true))} className="gl-unset" style={{ alignSelf: "flex-start", minHeight: 24, display: "flex", alignItems: "center", fontSize: 13, fontWeight: 800, color: "rgb(226,196,114)", textDecoration: "underline" }}>
        Check the minimum
      </button>
    );
  };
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
    const s = screens[i];
    if (!s || s.kind === "jobs") {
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

  /** The feed is on screen i: the one it was on is seen, the new one arrives (a card may hold the feed). */
  const settle = (i: number) => {
    const prev = jobsIn(screens[index]);
    if (prev.length) setSeen((s) => ({ ...s, ...Object.fromEntries(prev.map((j) => [j.id, true as const])) }));
    setIndex(i);
    arrive(i);
  };

  const onScroll = () => {
    const el = feedRef.current;
    // ORDER 960: the jump under a saved job's movement is settled by the movement itself, at its end.
    if (!el || movingRef.current) return;
    const i = Math.round(el.scrollTop / (el.clientHeight || height || 1));
    if (i === index) return;
    settle(i);
  };

  // A job brought on screen counts one view (the route counts once per visitor per job per day).
  const counted = useRef<Record<string, true>>({});
  const [viewed, setViewed] = useState<Record<string, true>>({});
  useEffect(() => {
    // Every job on the screen is on screen: a computer showing 2 or 4 counts a view for each.
    for (const j of jobsIn(screens[index])) {
      if (counted.current[j.id]) continue;
      counted.current[j.id] = true;
      // A public advert's view is the one its market job page counts (DO 7).
      void (j.advert ? marketEvent(j.advert.id, "view") : engagement(j.id, "view")).then((ok) => ok && setViewed((v) => ({ ...v, [j.id]: true })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jobsIn reads screens and shown, both listed
  }, [index, screens, shown]);

  const loading = useRef<Record<string, true>>({});
  // ORDER 860: a public advert's own record (Check if I fit, key facts, text) is read when it comes on
  // screen or is next, once a visit; the feed itself stays as light as the list it is made from.
  useEffect(() => {
    const near = [index - 1, index, index + 1].flatMap((i) => jobsIn(screens[i])).filter((j) => Boolean(j.advert));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jobsIn reads screens and shown, both listed
  }, [index, screens, shown]);

  /** ORDER 959: a job is saved for this visit, or (our own job, signed in) on the profile. */
  const isSaved = (j: GlimtJob) => (j.advert ? visitSaves.adverts.includes(j.id) : visitSaves.own.includes(j.id) || Boolean(onProfile[j.id]));
  const say = (text: string) => setNote((t) => ({ text, n: (t?.n ?? 0) + 1 }));

  /**
   * ORDER 959, his words of 10 December 2026: "se salveaza temporar joburile in acel save daca nu are cont".
   * Anyone can save any job. A visitor's save is kept for the visit; the first one in a visit opens the window
   * "Saved for this visit", every later one shows the short message on the photo. A signed-in candidate's save of
   * our own job goes to the profile through RecOS's saved-job route with his own session; a public advert cannot
   * be on a profile, so it is kept for the visit for him too. A second press takes the job off again; a swipe to
   * the left only ever saves.
   */
  const saveJob = (j: GlimtJob, from?: HTMLElement | null, swipe = false) => {
    if (movingRef.current) return;
    // His word, 19 December 2026: no save without signing in, so a visitor never loses what he kept.
    if (!signedIn) return setAskSave(true);
    const step = saveStep({ saved: isSaved(j), swipe, advert: Boolean(j.advert), signedIn, told: visitSaves.told || visitTold() });
    if (step === "unsave") return unsaveJob(j);
    if (step === "none") return;
    navigator.vibrate?.(12);
    // A public advert's Keep counter moves as before; nothing about the visitor goes with it.
    if (j.advert) void marketEvent(j.advert.id, "keep");
    if (step === "profile") {
      setOnProfile((p) => ({ ...p, [j.id]: true }));
      void sendProfileSaves([j.id]).then((a) => {
        if (a?.saved.includes(j.id)) return;
        setOnProfile(({ [j.id]: _gone, ...rest }) => (void _gone, rest));
        // Not written: kept for the visit, so the next page of the visit moves it (a closed job is not kept).
        if (!a?.closed.includes(j.id)) setVisitSaves(setVisitSaved("own", j.id, true));
      });
      say(PROFILE_NOTE);
    } else {
      const next = setVisitSaved(j.advert ? "advert" : "own", j.id, true);
      if (step === "window") {
        markVisitTold();
        setAskSave(true);
      } else say(VISIT_NOTE);
      setVisitSaves({ ...next, told: true });
    }
    // The save is stored above; what follows only shows it and never decides it.
    savedMove(from);
  };

  const unsaveJob = (j: GlimtJob) => {
    setVisitSaves(setVisitSaved(j.advert ? "advert" : "own", j.id, false));
    if (j.advert || !onProfile[j.id]) return;
    setOnProfile(({ [j.id]: _gone, ...rest }) => (void _gone, rest));
    void sendProfileSaves([j.id], false).then((a) => {
      if (!a) setOnProfile((p) => ({ ...p, [j.id]: true }));
    });
  };

  /** The Save button of the screen in view: the rail on a phone, the round button on the card. */
  const saveButton = (scope: ParentNode | null | undefined) => scope?.querySelector<HTMLElement>("[data-gl-save]") ?? null;
  const railSave = (at: number) => saveButton(feedRef.current?.parentElement?.querySelector(".gl-rail")) ?? saveButton(feedRef.current?.children[at]);

  /** The Save button's own bump, and gold for half a second. */
  const flashSave = (btn: HTMLElement | null) => {
    if (!btn) return;
    btn.animate?.(BUMP_FRAMES, BUMP_MS);
    btn.classList.add("gl-flash");
    window.clearTimeout(goldTimer.current);
    goldTimer.current = window.setTimeout(() => btn.classList.remove("gl-flash"), GOLD_MS);
  };

  /**
   * ORDER 960: a save has been stored. On a single job of the feed the job shrinks into the Save button and the next
   * screen turns in underneath it, so the feed is never empty and ends one screen on; otherwise only the button's
   * own bump and gold play. With reduced motion the feed goes to the next screen at once.
   */
  const savedMove = (from?: HTMLElement | null) => {
    const el = feedRef.current;
    const move = decideSave({
      savable: true,
      onFeed: !details,
      jobsOnScreen: jobsIn(screens[index]).length,
      index,
      screens: screens.length,
      moving: movingRef.current,
    });
    const reduced = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (move === "none" || !el) return;
    const to = index + 1;
    if (move === "flash") return reduced ? undefined : flashSave(from ?? railSave(index));
    if (reduced) {
      el.scrollTo({ top: to * (el.clientHeight || height), behavior: "auto" });
      settle(to);
      return;
    }
    const slide = el.children[index] as HTMLElement | undefined;
    const next = el.children[to] as HTMLElement | undefined;
    const btn = from ?? railSave(index);
    if (!slide || !next || !btn) return;
    const h = el.clientHeight || height;
    const a = slide.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    const k = a.width / (slide.offsetWidth || 1) || 1;
    const first = goneFrames(h)[0];
    movingRef.current = true;
    el.style.pointerEvents = "none";
    // A snap point follows the transformed box of its slide: the feed would be pulled along with the shrinking job.
    const snap = el.style.scrollSnapType;
    el.style.scrollSnapType = "none";
    slide.style.transformOrigin = `${(b.left + b.width / 2 - a.left) / k}px ${(b.top + b.height / 2 - a.top) / k}px`;
    slide.style.zIndex = "3";
    slide.style.borderRadius = GONE_RADIUS;
    slide.style.transform = first.transform;
    next.style.transformOrigin = "left center";
    next.style.transform = turnFrames()[0].transform;
    next.style.opacity = String(turnFrames()[0].opacity);
    // The next screen is brought to the top of the feed at once; the slide that was there is carried back over it.
    el.scrollTo({ top: to * h, behavior: "auto" });
    const gone = slide.animate?.(goneFrames(h), { duration: MOVE_MS, easing: GONE_EASING, fill: "forwards" });
    const turn = next.animate?.(turnFrames(), { duration: TURN_MS, easing: TURN_EASING, fill: "forwards" });
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      moveEnd.current = null;
      window.clearTimeout(fallback);
      gone?.cancel();
      turn?.cancel();
      for (const n of [slide, next]) for (const prop of ["transform", "transformOrigin", "zIndex", "opacity", "borderRadius"] as const) n.style[prop] = "";
      el.style.pointerEvents = "";
      el.style.scrollSnapType = snap;
      movingRef.current = false;
      settle(to);
      window.requestAnimationFrame(() => flashSave(saveButton(next) ?? railSave(to)));
    };
    const fallback = window.setTimeout(end, MOVE_MS + 150);
    moveEnd.current = end;
    if (gone) gone.onfinish = end;
  };
  useEffect(
    () => () => {
      window.clearTimeout(goldTimer.current);
      moveEnd.current?.();
    },
    [],
  );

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

  // The Save button's small bump when a swipe to the left saves, so the swipe is seen to have done something.
  const [swipeSaved, setSwipeSaved] = useState<{ id: string; n: number } | null>(null);
  const side = (s: "details" | "save") => {
    const j = jobsIn(screens[index])[0];
    if (!j || movingRef.current) return;
    if (s === "details") return setDetails(j);
    setSwipeSaved((b) => ({ id: j.id, n: (b?.n ?? 0) + 1 }));
    saveJob(j, null, true);
  };
  const sideRef = useRef(side);
  useEffect(() => {
    sideRef.current = side;
  });
  const [swipe] = useState(() => sideSwipeHandlers((s) => sideRef.current(s)));
  const saveIcon = (j: GlimtJob, icon: ReactNode) =>
    swipeSaved?.id === j.id ? <span key={swipeSaved.n} className="gl-on" style={{ display: "flex" }}>{icon}</span> : icon;

  const cur = jobsIn(screens[index])[0] ?? null;

  // ORDER 958: the tap hints. One pass a day per browser: 4 s of stillness, then a finger taps each target of
  // the job in view in turn (tap-hints.ts holds the rules); the bottom line waits until the pass is over.
  const hintEligible = jobsIn(screens[index]).length === 1 && (!wide || perPage === 1 || Boolean(cur?.video));
  const [hint, setHint] = useState<HintTarget | null>(null);
  const [hintOver, setHintOver] = useState(false);
  const hintCtl = useRef<HintController | null>(null);
  const hintActed = useRef(false);
  const hintLive = useRef({ eligible: false, hasRecommend: false, blocked: false });
  useEffect(() => {
    hintLive.current = {
      eligible: hintEligible,
      hasRecommend: Boolean(cur?.advert),
      blocked: Boolean(qp || quiz || details || askSave || filtersOpen || payOpen),
    };
  });
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setHintOver(true);
      return;
    }
    let store: Storage | null = null;
    try {
      store = window.localStorage;
    } catch {
      store = null;
    }
    const ctl = createHintController({
      store,
      now: () => new Date(),
      timers: { set: (fn, ms) => window.setTimeout(fn, ms), clear: (id) => window.clearTimeout(id as number) },
      steps: () => hintSteps(hintLive.current.hasRecommend),
      canStart: () => {
        const l = hintLive.current;
        return l.eligible && !l.blocked && document.visibilityState === "visible" && !document.querySelector('.glimt [role="dialog"]');
      },
      onStep: setHint,
      onEnd: () => setHintOver(true),
    });
    hintCtl.current = ctl;
    const touched = () => {
      hintActed.current = true;
      ctl.activity();
    };
    const events = ["pointerdown", "touchstart", "keydown", "wheel"] as const;
    for (const e of events) window.addEventListener(e, touched, { capture: true, passive: true });
    document.addEventListener("scroll", touched, true);
    const visibility = () => (document.visibilityState === "hidden" ? ctl.cancel() : ctl.arm());
    document.addEventListener("visibilitychange", visibility);
    if (document.visibilityState === "visible") ctl.arm();
    return () => {
      for (const e of events) window.removeEventListener(e, touched, { capture: true });
      document.removeEventListener("scroll", touched, true);
      document.removeEventListener("visibilitychange", visibility);
      ctl.cancel();
      hintCtl.current = null;
    };
  }, []);
  // A person who swiped to another job already knows how it works: no pass today, the bottom line shows.
  const hintIndex = useRef(index);
  useEffect(() => {
    if (hintIndex.current === index) return;
    hintIndex.current = index;
    if (hintActed.current) hintCtl.current?.dismiss();
  }, [index]);
  const hintOn = (j: GlimtJob, target: HintTarget) => hint === target && cur?.id === j.id;
  const hintPulse = (j: GlimtJob) => cur?.id === j.id;
  /** The line at the bottom of a job screen stays hidden while a pass may still come or is running. */
  const footHidden = hintEligible && !hintOver;
  const jobsUpTo = jobsBefore(index + 1);
  const filtered = Boolean(filter.city || filter.role || filter.industry || fitOnly || link.active);
  const filterCount = [filter.city, filter.role, filter.industry, fitOnly].filter(Boolean).length + link.chips.length;
  const openFilters = () => (wide ? setDeskFilters(true) : setFiltersOpen(true));
  /** The job list's choices as Glimt shows them: up to three, else the first two and "+N more" (ORDER 955). */
  const listShown = listChipsShown(link.chips);
  const listChipItems: PhoneChip[] = [
    ...listShown.shown.map((c) => ({ key: `l-${c.key}`, label: c.label, green: false, clear: () => (c.remove(), setIndex(0), toTop()) })),
    ...(listShown.more ? [{ key: "l-more", label: `+${listShown.more} more`, green: false, more: true, clear: openFilters }] : []),
  ];
  const closeDeskFilters = useCallback(() => setDeskFilters(false), []);
  /** Might fit, on the phone's rule: without answers the check starts, with them the switch flips. */
  const pressFit = () => {
    setFiltersOpen(false);
    setDeskFilters(false);
    if (!fitAns) return setQuiz({ step: 0 });
    setFitOnly((v) => !v);
    setIndex(0);
    toTop();
  };
  /** The computer's Filters list: each row shows the chosen value or "All" and opens the existing picker. */
  const deskFilterRows = (["city", "role", "industry"] as const).map((k) => {
    const v = filter[k];
    const value = !v ? "All" : k === "industry" ? v.charAt(0) + v.slice(1).toLowerCase() : k === "role" ? roleLabelOf(jobs, v) : v;
    return { key: k, label: { city: "City", role: "Role", industry: "Industry" }[k], value, onPress: () => (setDeskFilters(false), setQp(k)) };
  });
  /** "Clear" and the end card's gold button: Glimt's own filters and the job list's choices (ORDER 955). */
  const clearAll = () => {
    setFilter({ city: null, role: null, industry: null });
    setFitOnly(false);
    link.clear();
    setDeskFilters(false);
    setFiltersOpen(false);
    setIndex(0);
    toTop();
  };
  const contentTop = phoneContentTop(filtered ? chipsH : 0);
  // ORDER 951: the chosen filters as chips, in this order, for the phone's own band above the photo.
  const chipList: PhoneChip[] = [
    ...listChipItems,
    filter.city ? { key: "city", label: filter.city, green: false, clear: () => (setFilter((f) => ({ ...f, city: null })), setIndex(0)) } : null,
    fitOnly ? { key: "fit", label: "Might fit you", green: true, clear: () => (setFitOnly(false), setIndex(0)) } : null,
    filter.role ? { key: "role", label: roleLabelOf(jobs, filter.role), green: false, clear: () => (setFilter((f) => ({ ...f, role: null })), setIndex(0)) } : null,
    filter.industry ? { key: "industry", label: filter.industry.charAt(0) + filter.industry.slice(1).toLowerCase(), green: false, clear: () => (setFilter((f) => ({ ...f, industry: null })), setIndex(0)) } : null,
  ].filter((c): c is PhoneChip => c !== null);
  const chipKey = chipList.map((c) => c.label).join("|");
  const chipsShown = chipWidths.length === chipList.length ? chipsThatFit(chipWidths, Math.max(0, width - 32), 6, 56) : chipList.length;
  const endIndex = screens.length;
  // ORDER 858, board PhoneOwn at 390 x 844: a square picture card as wide as the screen less 20 px a
  // side (lower on a short phone), the round buttons rising from 34 px above its lower edge, never down
  // onto Apply, and the hint about 110 px from the bottom. Used on a phone only (the CSS above).
  const footH = Math.max(80, Math.min(110, Math.round(height * 0.13)));
  const cardH = Math.max(200, Math.min(width - 40, height - 494 - (contentTop - 74)));
  const railTop = Math.min(contentTop + cardH - 34, height - footH - 44 - 12 - 273);

  useEffect(() => {
    const el = chipSizeRef.current;
    if (!el) return void setChipWidths([]);
    setChipWidths(Array.from(el.children).map((c) => Math.ceil((c as HTMLElement).getBoundingClientRect().width)));
  }, [chipKey, width]);

  useEffect(() => {
    const el = chipsRef.current;
    if (!el) return void setChipsH(0);
    const measure = () => setChipsH(Math.ceil(el.getBoundingClientRect().height));
    measure();
    const watch = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    watch?.observe(el);
    return () => watch?.disconnect();
  }, [chipKey, chipsShown, wide]);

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
    // ORDER 1037: only the chosen role's jobs; another role and an advert with no verdict are left out.
    const rows = roleResultRows(fitAns, jobs);
    const n = rows.filter((r) => r.tag === "fits").length;
    const hasTrade = rows.length > 0;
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

  const sheet = (onClose: () => void, label: string, children: ReactNode, z = 6, w = 480) =>
    wide ? (
      // On a computer a small window in the middle (boards Quiz and Result), closed by its X or around it.
      <>
        <div onClick={onClose} style={{ position: "absolute", inset: 0, zIndex: z - 1, background: "rgba(5,11,18,.6)" }} />
        <div role="dialog" aria-label={label} aria-modal="true" className="gd-dlg" style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", zIndex: z, width: w, maxWidth: "calc(100% - 48px)", maxHeight: "calc(100% - 48px)", overflowY: "auto", boxSizing: "border-box", padding: 28, borderRadius: 28, background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", gap: 16, boxShadow: "0 30px 80px rgba(0,0,0,.5)" }}>
          <button type="button" onClick={onClose} aria-label="Close" className="gl-unset" style={{ position: "absolute", right: 16, top: 16, width: 44, height: 44, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Svg d="M6 6l12 12M18 6L6 18" size={18} stroke="#0D1B2A" width={2.4} />
          </button>
          {children}
        </div>
      </>
    ) : (
    <BottomSheet onClose={onClose} label={label} z={z}>{children}</BottomSheet>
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
    const next = shown[(screens[si] as { items: number[] }).items[0] + 1];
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
            <div className="gl-photo gl-vid" data-gl-pic="" style={{ flex: 1, position: "relative" }} onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))}>
              {j.engagement === "staffing" ? <div aria-hidden="true" style={{ position: "absolute", inset: "0 18px", borderRadius: 22, boxShadow: "inset 0 0 0 2px #E2C472", pointerEvents: "none" }} /> : null}
              <EngagementSign engagement={j.engagement} />
            </div>
          ) : j.advert ? (
            <div onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))} className="gl-photo gl-pub" data-gl-pic="" style={{ position: "relative", flex: "0 1 auto", minHeight: 180, width: "100%", height: cardH, ["--gl-ph" as string]: `${cardH}px` }}>
              <div style={{ position: "relative", width: "100%", height: "100%" }}>
                <Poster advert={j.advert} />
                <PublicSign />
              </div>
              {burst === j.id ? <Svg d={HEART} size={110} stroke="none" fill="#fff" style={{ position: "absolute", left: "50%", top: "50%", animation: "glBurst .8s ease-out both" }} /> : null}
            </div>
          ) : (
            <div onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))} className="gl-photo" data-gl-pic="" style={{ position: "relative", flex: "0 1 auto", minHeight: 180, width: "100%", height: cardH, ["--gl-ph" as string]: `${cardH}px` }}>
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
                  <HintArrow active={hintOn(j, "category")} />
                </button>
                {isNew ? <span style={{ height: 18, padding: "0 7px", borderRadius: 999, background: "#5FD39A", color: "#0D1B2A", fontSize: 10, fontWeight: 800, letterSpacing: ".08em", display: "flex", alignItems: "center" }}>NEW</span> : null}
              </div>
              <button type="button" onClick={() => setQp("role")} aria-label="Choose another role" className="gl-unset" style={{ textAlign: "left" }}>
                <h2 className="gl-title" style={{ margin: 0, fontSize: 24, lineHeight: 1.14, fontWeight: 800, letterSpacing: "-.02em" }}>
                  {j.role}
                  <HintArrow active={hintOn(j, "role")} style={{ marginLeft: 8 }} />
                </h2>
              </button>
              <p className="gl-pay" style={{ margin: "2px 0 0", fontSize: 19, fontWeight: 800, color: "#E2C472" }}>{j.pay}</p>
              {minimumLink(j)}
              {local ? <span className="gl-eur" style={{ fontSize: 12, fontWeight: 600, color: "#B9C6D3" }}>{local}</span> : null}
              <button type="button" onClick={() => setQuiz({ step: 0 })} className="gl-unset gl-finder" style={{ alignSelf: "flex-start", marginTop: 4, display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "#DDE5EE" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E2C472" }} />
                Job finder<span style={{ fontWeight: 800, color: "#E2C472" }}><W ph="Check in 5 taps" pc="Check in 5 clicks" /></span>
              </button>
              <div className="gl-lines" style={{ display: "grid", gap: 4, marginTop: 24 }}>
                <button type="button" onClick={() => setQp("city")} aria-label={j.city ? `Show only jobs in ${j.city}` : "Choose a city"} className="gl-unset gl-line" style={{ display: "flex", alignItems: "center", gap: 9, padding: "2px 0" }}>
                  <Svg d={PIN} />
                  <span style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.25 }}>
                    {j.city ? <>{j.city}, <W ph={countryName(j.country)} pc={j.country} /></> : countryName(j.country)}
                  </span>
                  <HintArrow active={hintOn(j, "city")} />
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
              <GlimtRecommend id={j.advert.id} advert={adverts[j.advert.id]} check={fitAns ? encodeCheck(fitAns) : null} className="gl-unset gl-btn gl-white" pulse={hintPulse(j)} finger={hintOn(j, "recommend")} />
            ) : (
              <GlimtApply job={j} check={fitAns ? encodeCheck(fitAns) : null} pulse={hintPulse(j)} />
            )}
            <HintDetails onClick={() => setDetails(j)} className="gl-btn gl-ghost" finger={hintOn(j, "details")} />
          </div>
          <div className="gl-foot gh-foot" style={{ opacity: footHidden ? 0 : 1, flex: "none", height: 64, display: "flex", alignItems: "center", justifyContent: "center", ["--gl-fh" as string]: `${footH}px`, ["--gl-fp" as string]: `${Math.round(footH * 0.3)}px` }}>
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
    const active = screens[index] && slotKey(screens[index], index) === `facts-${i}`;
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
          {/* DEV-SBY7V8: only where /info-salary answers this visitor; otherwise the window opened on a 404. */}
          {pay.live ? (
            <button type="button" onClick={() => (window.clearInterval(timers.current.page), setPayOpen(true))} className="gl-unset gl-btn gl-gold" style={{ alignSelf: "stretch", height: 54, flex: "none" }}>
              Check my pay
            </button>
          ) : null}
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
    const s = screens[index];
    const afterJob = s?.kind === "facts" ? s.afterJob : -1;
    const key = payTrade ?? shown[afterJob]?.fit?.trade_key ?? null;
    const slug = key ? pay.trades[key]?.slug : null;
    return payFrameHref(slug);
  })();

  const qpRows = (() => {
    if (!qp) return [];
    const all = { role: "All roles", city: "All cities", industry: "All categories" }[qp];
    const q = qpSearch.trim().toLowerCase();
    // DEV-RK943C: a list counts only the jobs the other chosen filters leave, never the whole feed.
    const base = jobsMatching(jobs, filter, qp, fitKeep);
    const rows = qp === "role" ? roleOptions(base) : qp === "city" ? cityOptions(base) : plainOptions(base, (j) => j.industry);
    return [{ name: all, value: null as string | null, n: base.length }, ...rows].filter(
      (r) => !q || r.value === null || r.name.toLowerCase().includes(q),
    );
  })();

  // ---------------------------------------------------------------- the computer (ORDER 857)
  // The boards of 8 December 2026 (mockups/glimt-desktop-2026-12-08): Main, Menu, Two, Four, Video,
  // Check, Story and End. The same state, rules and counters as the phone above; only the drawing differs.
  const regHref = `${REG}?source=glimt${fitAns ? `&check=${encodeURIComponent(encodeCheck(fitAns))}` : ""}`;
  const keepFirst = useRef<string | null>(null);
  const setPerPage = (n: PerPage) => {
    if (n === perPage) return;
    try {
      window.localStorage.setItem(PER_PAGE_KEY, String(n));
    } catch {
      // A browser that refuses storage keeps the choice for this visit.
    }
    // The job first on screen stays on screen after the change.
    keepFirst.current = jobsIn(screens[index])[0]?.id ?? null;
    setPerPageState(n);
    // On a Glimt card there is no job to keep: the regrouped feed starts again at its first screen.
    if (keepFirst.current == null) {
      clearTimers();
      setLock(0);
      setIndex(0);
      feedRef.current?.scrollTo({ top: 0 });
    }
  };
  useEffect(() => {
    const id = keepFirst.current;
    if (id == null) return;
    keepFirst.current = null;
    const to = screens.findIndex((s) => jobsIn(s).some((j) => j.id === id));
    if (to < 0) return;
    setIndex(to);
    feedRef.current?.scrollTo({ top: to * (feedRef.current.clientHeight || height) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per new cut of the screens
  }, [screens]);

  /** One screen down or up: the arrows, one wheel move and the arrow keys. Never while a card holds the feed. */
  const go = (d: 1 | -1) => {
    const el = feedRef.current;
    if (!el || lock > 0 || movingRef.current) return;
    const to = Math.max(0, Math.min(endIndex, index + d));
    if (to !== index) el.scrollTo({ top: to * (el.clientHeight || height), behavior: "smooth" });
  };
  const goRef = useRef(go);
  goRef.current = go;
  const turnPage = (d: 1 | -1) => {
    const s = screens[index];
    if (s?.kind !== "facts") return;
    const story = factsFor(s.afterJob);
    const total = story.pages.length + (story.legal?.legalCert != null ? 1 : 0);
    window.clearInterval(timers.current.page);
    setPage((p) => Math.max(0, Math.min(total - 1, p + d)));
  };
  const turnRef = useRef(turnPage);
  turnRef.current = turnPage;
  const anyOpen = Boolean(details || quiz || askSave || qp || filtersOpen || payOpen);
  useEffect(() => {
    const el = feedRef.current;
    if (!el || !wide) return;
    // His board Main: "un job la o mișcare" of the wheel. A mouse wheel notch moves one screen; a
    // trackpad's long stream of small moves counts as one, until it has been still for a moment.
    let last = 0;
    let moved = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      // A window opened from a job (Share is a dialog inside the feed) scrolls itself; the feed stays put.
      if ((e.target as Element | null)?.closest?.('dialog, [role="dialog"], [aria-modal="true"]')) return;
      e.preventDefault();
      const now = Date.now();
      const fresh = now - last > 250;
      last = now;
      if (!fresh || now - moved < 450) return;
      moved = now;
      goRef.current(e.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [wide]);
  useEffect(() => {
    if (!wide || anyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      // A window of the site opened from Glimt (Share, Apply) keeps its own keys.
      const open = document.querySelectorAll('[aria-modal="true"], dialog[open], .ams.sheet-host .sheet');
      if (Array.from(open).some((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden")) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        goRef.current(e.key === "ArrowDown" ? 1 : -1);
      } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        turnRef.current(e.key === "ArrowRight" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wide, anyOpen]);

  const likeOf = (j: GlimtJob) => Math.max(0, j.likes + (likeDelta[j.id] ?? 0));
  const viewsOf = (j: GlimtJob) => j.views + (viewed[j.id] ? 1 : 0);
  const sharesOf = (j: GlimtJob) => j.shares + (shareDelta[j.id] ?? 0);
  const onShared = (j: GlimtJob) => () => setShareDelta((d) => ({ ...d, [j.id]: (d[j.id] ?? 0) + 1 }));
  const shareBtn = (j: GlimtJob, className: string, trigger: ReactNode) =>
    j.advert ? (
      <GlimtMarketShare key={`s-${j.id}`} job={j} className={className} onCounted={onShared(j)} trigger={trigger} />
    ) : (
      <JobShareButton key={`s-${j.id}`} id={j.id} title={j.title} path={j.href} place={j.city} pay={j.pay} className={className} onCounted={onShared(j)} trigger={trigger} />
    );
  const onSave = (j: GlimtJob, from?: HTMLElement) => saveJob(j, from);
  const saved = isSaved;
  /** ORDER 959: where the saved message sits: the centre of the photo in view, or of Details' photo when it is open. */
  const notePlace = (): DOMRect | null => {
    const root = feedRef.current?.parentElement;
    if (!root) return null;
    const box = root.getBoundingClientRect();
    if (details) return root.querySelector<HTMLElement>("[data-gl-pic-details]")?.getBoundingClientRect() ?? box;
    let best: DOMRect | null = null;
    let area = 0;
    for (const el of Array.from(root.querySelectorAll<HTMLElement>("[data-gl-pic]"))) {
      const r = el.getBoundingClientRect();
      // The job going into the Save button is shrinking; the message stays on the screen in view.
      if (r.width < el.offsetWidth * 0.9) continue;
      const w = Math.min(r.right, box.right) - Math.max(r.left, box.left);
      const h = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
      if (w > 0 && h > 0 && w * h > area) {
        area = w * h;
        best = r;
      }
    }
    return best ?? box;
  };
  const like = (j: GlimtJob) => (
    <Svg d={HEART} size={23} stroke={liked[j.id] ? "#FF4D6D" : "#fff"} fill={liked[j.id] ? "#FF4D6D" : "none"} width={2} />
  );

  /** The four round buttons beside the facts (boards Main and Two): views, like, share, save. */
  const rounds = (j: GlimtJob) => (
    <div style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <div role="img" aria-label={`${viewsOf(j)} views`} className="gd-round">
        <span>
          <Svg d={EYE} size={22} stroke="#fff" />
        </span>
        <span>{viewsOf(j)}</span>
      </div>
      <button type="button" aria-label="Like" aria-pressed={Boolean(liked[j.id])} className={`gl-unset gd-round ${liked[j.id] ? "gl-on" : ""}`} onClick={() => toggleLike(j)}>
        <span>{like(j)}</span>
        <span>{likeOf(j)}</span>
      </button>
      {shareBtn(
        j,
        "gl-unset gd-round",
        <>
          <span>
            <Svg d={SHARE} size={21} stroke="#fff" />
          </span>
          <span>{sharesOf(j)}</span>
        </>,
      )}
      <button type="button" aria-label={saved(j) ? "Saved" : "Save"} aria-pressed={saved(j)} className="gl-unset gd-round" data-gl-save="" onClick={(e) => onSave(j, e.currentTarget)}>
        <span>
          <Svg d={BOOKMARK} size={21} stroke="#fff" fill={saved(j) ? "#fff" : "none"} />
        </span>
        <span>{saved(j) ? "Saved" : "Save"}</span>
      </button>
    </div>
  );

  /** The small counters under a picture on board Four. */
  const minis = (j: GlimtJob) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "0 4px" }}>
      <div role="img" aria-label={`${viewsOf(j)} views`} className="gd-mini">
        <Svg d={EYE} size={18} stroke="#fff" />
        {viewsOf(j)}
      </div>
      <button type="button" aria-label="Like" aria-pressed={Boolean(liked[j.id])} className={`gl-unset gd-mini ${liked[j.id] ? "gl-on" : ""}`} onClick={() => toggleLike(j)}>
        <Svg d={HEART} size={18} stroke={liked[j.id] ? "#FF4D6D" : "#fff"} fill={liked[j.id] ? "#FF4D6D" : "none"} />
        {likeOf(j)}
      </button>
      {shareBtn(
        j,
        "gl-unset gd-mini",
        <>
          <Svg d={SHARE} size={17} stroke="#fff" />
          {sharesOf(j)}
        </>,
      )}
      <button type="button" aria-label={saved(j) ? "Saved" : "Save"} aria-pressed={saved(j)} className="gl-unset gd-mini" data-gl-save="" onClick={(e) => onSave(j, e.currentTarget)}>
        <Svg d={BOOKMARK} size={18} stroke="#fff" fill={saved(j) ? "#fff" : "none"} />
      </button>
    </div>
  );

  /** Apply (or Recommend me on a public advert) and Details, 160 x 44 side by side, as drawn. */
  const deskActs = (j: GlimtJob, marginTop: number | string = 28) => (
    <div className="gh-acts" style={{ marginTop, display: "flex", gap: 12 }}>
      {j.advert ? (
        <GlimtRecommend id={j.advert.id} advert={adverts[j.advert.id]} check={fitAns ? encodeCheck(fitAns) : null} className="gl-unset gl-btn gl-white gd-btn" pulse={hintPulse(j)} finger={hintOn(j, "recommend")} />
      ) : (
        <GlimtApply job={j} check={fitAns ? encodeCheck(fitAns) : null} className="gl-btn gl-gold gd-btn" pulse={hintPulse(j)} />
      )}
      <HintDetails onClick={() => setDetails(j)} className="gl-btn gl-ghost gd-btn" finger={hintOn(j, "details")} />
    </div>
  );

  const line = (icon: string, body: ReactNode, size = 15) => (
    <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: size, fontWeight: 700, color: "#DDE5EE" }}>
      <Svg d={icon} size={size + 3} />
      {body}
    </span>
  );
  const employerLine = (j: GlimtJob, size = 15) =>
    line(
      BUILDING,
      <span>
        <span style={{ fontWeight: 600, color: "#B9C6D3" }}>Employer: </span>
        <span style={{ fontWeight: 800, color: "#fff" }}>{j.employer}</span>
      </span>,
      size,
    );
  /** The lines after the employer on boards Main and Two: who may apply, the language, then the job's own facts. */
  const moreLines = (j: GlimtJob, size = 15) => (j.advert ? publicLines(j, size) : (
    <>
      {line(GLOBE, "EU/EEA citizens", size)}
      {j.fit?.language ? line(SPEECH, `Language: ${j.fit.language === "norwegian" ? "Norwegian" : "English"}`, size) : null}
      {j.facts.map((f) => (
        <span key={f}>{line(/accommodation|housing/i.test(f) ? HOUSE : FACT_ICON, f, size)}</span>
      ))}
    </>
  ));
  /**
   * Board MixOne: a public advert's lines after the employer, each only as its own record states it
   * (read once when it comes near): the first thing the employer asks for, the language, the start.
   */
  const publicLines = (j: GlimtJob, size: number) => {
    const a = j.advert ? adverts[j.advert.id] : undefined;
    const t = MARKET_TEXTS.en;
    if (!a || a === "missing" || a.state !== "open") {
      return j.fit?.language ? line(SPEECH, `Language: ${j.fit.language === "norwegian" ? "Norwegian" : "English"}`, size) : null;
    }
    const asks = a.sections.find((s) => s.title === t.employerAsks)?.items[0]?.trim();
    const language = a.facts.find((r) => r.label === t.language)?.value;
    const start = a.facts.find((r) => r.label === t.start)?.value;
    return (
      <>
        {asks ? line(GLOBE, <span lang={a.wordsLang === "nb" ? "nb" : undefined}>{asks}</span>, size) : null}
        {language ? line(SPEECH, `Language: ${language}`, size) : null}
        {start ? line(CALENDAR, `Start: ${start}`, size) : null}
      </>
    );
  };
  const isNewJob = (j: GlimtJob) => lastVisit != null && j.posted != null && Date.parse(j.posted) > lastVisit;
  const newTag = (big: boolean) => (
    <span style={{ height: big ? 20 : 18, padding: big ? "0 8px" : "0 7px", borderRadius: 999, background: "#5FD39A", color: "#0D1B2A", fontSize: big ? 11 : 10, fontWeight: 800, letterSpacing: ".08em", display: "flex", alignItems: "center" }}>NEW</span>
  );

  /** A square picture in a grid card: the photo covering it with its sign, or a public advert's poster. */
  const gridPic = (j: GlimtJob, radius: number, near: boolean) =>
    j.advert ? (
      <div style={{ position: "relative", width: "100%", height: "100%" }}>
        <Poster advert={j.advert} radius={radius} desk />
        <PublicSign />
      </div>
    ) : (
      <>
        {near ? (
          <img
            src={j.photo}
            alt={j.title}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: radius, filter: "drop-shadow(0 12px 26px rgba(0,0,0,.45))", ...(j.engagement === "staffing" ? { outline: "2px solid #E2C472", outlineOffset: -2 } : null) }}
          />
        ) : null}
        <EngagementSign engagement={j.engagement} />
      </>
    );
  const cardGround = (j: GlimtJob, near: boolean) => (
    <>
      {j.advert ? (
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: `radial-gradient(120% 70% at 70% 20%, ${POSTER_TONES[j.advert.tone].glow} 0%, ${POSTER_TONES[j.advert.tone].ground} 60%, #050B12 100%)`, opacity: 0.75 }} />
      ) : near ? (
        <img src={j.photo} alt="" style={{ position: "absolute", left: -60, top: -60, width: "calc(100% + 120px)", height: "calc(100% + 120px)", objectFit: "cover", filter: "blur(40px) brightness(.5) saturate(1.3)" }} />
      ) : null}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,11,18,.3) 0%, rgba(5,11,18,.7) 100%)" }} />
    </>
  );
  const screenGround = (j: GlimtJob | undefined, near: boolean, dim = false) => (
    <>
      {j?.advert ? (
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: `radial-gradient(120% 60% at 70% 20%, ${POSTER_TONES[j.advert.tone].glow} 0%, ${POSTER_TONES[j.advert.tone].ground} 55%, #050B12 100%)`, opacity: 0.75 }} />
      ) : j && near ? (
        <img src={j.photo} alt="" style={{ position: "absolute", left: -120, top: -120, width: "calc(100% + 240px)", height: "calc(100% + 240px)", objectFit: "cover", filter: "blur(60px) brightness(.5) saturate(1.35)" }} />
      ) : null}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,11,18,.35) 0%, rgba(5,11,18,.15) 40%, rgba(5,11,18,.85) 100%)" }} />
      {dim ? <div style={{ position: "absolute", inset: 0, background: "rgba(5,11,18,.35)" }} /> : null}
    </>
  );

  /** The line at the bottom of a job screen: what the next wheel move brings. */
  const NUM = ["", "one", "two", "three", "four"];
  const footFor = (si: number) => {
    const here = screens[si];
    const nextJobs = jobsIn(screens.slice(si + 1).find((s) => s.kind === "jobs"));
    const video = here?.kind === "jobs" && here.items.length === 1 && Boolean(shown[here.items[0]]?.video) && perPage > 1;
    const text = !nextJobs.length
      ? "Scroll down · End of the list"
      : video && !nextJobs[0].video
        ? `Video jobs come first, one per screen · Scroll down: next ${NUM[nextJobs.length] ?? nextJobs.length} jobs`
        : `Scroll down · Next: ${nextJobs.map((j) => j.title.split(" (")[0]).join(", ")}`;
    return (
      <div className="gd-foot gd-shift gh-foot" style={{ opacity: footHidden ? 0 : 1, position: "absolute", right: 0, bottom: 30, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 13, color: "#DDE5EE" }}>
        <Svg d={CHEVRON} size={16} width={3} />
        {text}
      </div>
    );
  };

  /** A job with a video on a computer (board Video): the video in the picture's place, started by its own button. */
  const deskVideo = (j: GlimtJob) => (
    <DeskVideo src={j.video ?? ""} poster={j.photo} framed={j.engagement === "staffing"} onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))} />
  );

  /** Board Main (and Video): one job, the picture on the left, the facts and the round buttons on the right. */
  const deskOne = (j: GlimtJob, si: number) => {
    const near = Math.abs(si - index) <= 2;
    const local = payInEuro(j.hourly, pay);
    const t = tint[j.id] ?? (j.advert ? POSTER_TONES[j.advert.tone].glow : "#9A8A74");
    return (
      <section key={slotKey(screens[si], si)} className="gl-slide">
        {screenGround(j, near)}
        <div className="gd-stage gd-shift" style={{ position: "absolute", top: 112, bottom: 84, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div data-gl-pic="" style={{ position: "relative", flex: "none", width: "var(--gd-pic)", height: "var(--gd-pic)" }}>
            <div aria-hidden="true" style={{ position: "absolute", left: "7%", top: "11%", width: "86%", height: "78%", borderRadius: "50%", background: t, filter: "blur(80px)", opacity: 0.7, transition: "background .8s" }} />
            {j.video ? (
              deskVideo(j)
            ) : j.advert ? (
              <div onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))} style={{ position: "relative", width: "100%", height: "100%" }}>
                <Poster advert={j.advert} radius={24} desk />
                <PublicSign />
              </div>
            ) : near ? (
              <div onDoubleClick={() => (setBurst(j.id), toggleLike(j, true), window.setTimeout(() => setBurst(null), 820))} style={{ position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {/* The frame and the sign sit on the picture itself, drawn at its own size inside the square. */}
                <span style={{ position: "relative", display: "block", maxWidth: "100%", lineHeight: 0 }}>
                  <img
                    src={j.photo}
                    alt={j.title}
                    onLoad={(e) => {
                      if (tint[j.id]) return;
                      const c = tintOf(e.currentTarget);
                      if (c) setTint((m) => ({ ...m, [j.id]: c }));
                    }}
                    style={{ maxWidth: "100%", maxHeight: "var(--gd-pic)", display: "block", borderRadius: 24, filter: "drop-shadow(0 18px 40px rgba(0,0,0,.45))", ...(j.engagement === "staffing" ? { outline: "2px solid #E2C472", outlineOffset: -2 } : null) }}
                  />
                  {/* Board Main puts the sign 16 px in; the shared sign sits at 12, so it is moved 4 more. */}
                  <span style={{ position: "absolute", left: 4, top: 4, right: 0, bottom: 0, pointerEvents: "none" }}>
                    <EngagementSign engagement={j.engagement} />
                  </span>
                </span>
              </div>
            ) : null}
            {burst === j.id ? <Svg d={HEART} size={120} stroke="none" fill="#fff" style={{ position: "absolute", left: "50%", top: "50%", animation: "glBurst .8s ease-out both" }} /> : null}
          </div>
          <div style={{ flex: "0 1 420px", minWidth: 300, display: "flex", flexDirection: "column", gap: 8 }}>
            <DeskFilters
              open={deskFilters && cur?.id === j.id}
              count={filterCount}
              rows={deskFilterRows}
              fit={{ on: fitOnly, onPress: pressFit }}
              fromList={link.chips.map((c) => ({ key: c.key, label: c.label, onClear: () => (c.remove(), setIndex(0), toTop()) }))}
              onToggle={() => setDeskFilters((v) => !v)}
              onClose={closeDeskFilters}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button type="button" onClick={() => setQp("industry")} aria-label="Choose another category" className="gl-unset" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>
                {j.industry}
                <HintArrow active={hintOn(j, "category")} />
              </button>
              {isNewJob(j) ? newTag(true) : null}
            </div>
            <button type="button" onClick={() => setQp("role")} aria-label="Choose another role" className="gl-unset" style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 36, lineHeight: 1.14, fontWeight: 800, letterSpacing: "-.02em" }}>{j.role}</h2>
              <HintArrow active={hintOn(j, "role")} />
            </button>
            <p style={{ margin: "4px 0 0", fontSize: 26, fontWeight: 800, color: "#E2C472" }}>{j.pay}</p>
            {minimumLink(j)}
            {local ? <span style={{ fontSize: 14, fontWeight: 600, color: "#B9C6D3" }}>{local}</span> : null}
            <button type="button" onClick={() => setQuiz({ step: 0 })} className="gl-unset" style={{ marginTop: 6, alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "#DDE5EE" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E2C472" }} />
              Do you fit?<span style={{ fontWeight: 800, color: "#E2C472" }}>Check in 5 clicks</span>
            </button>
            <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 9 }}>
              <button type="button" onClick={() => setQp("city")} aria-label={j.city ? `Show only jobs in ${j.city}` : "Choose a city"} className="gl-unset" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, fontWeight: 800 }}>
                <Svg d={PIN} />
                {placeOf(j)}
                <HintArrow active={hintOn(j, "city")} />
              </button>
              {employerLine(j)}
              {moreLines(j)}
            </div>
            {deskActs(j)}
          </div>
          {rounds(j)}
        </div>
        {footFor(si)}
      </section>
    );
  };

  /** Boards Two and Four: two or four jobs on one screen, each with its own facts and buttons. */
  const deskGrid = (jobs: GlimtJob[], si: number) => {
    const near = Math.abs(si - index) <= 2;
    const four = perPage === 4;
    return (
      <section key={slotKey(screens[si], si)} className="gl-slide">
        {screenGround(jobs[0], near, true)}
        <div
          className="gd-grid gd-shift"
          style={{ position: "absolute", right: 112, top: 104, bottom: 76, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 596px))", gridTemplateRows: four ? "repeat(2, minmax(0, 348px))" : "minmax(0, 720px)", justifyContent: "center", alignContent: "center", gap: 24 }}
        >
          {jobs.map((j) => {
            const local = payInEuro(j.hourly, pay);
            const head = (titleSize: number, paySize: number) => (
              <>
                <div style={{ height: 18, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>{j.industry}</span>
                  {isNewJob(j) ? newTag(false) : null}
                </div>
                <h2 style={{ margin: 0, fontSize: titleSize, lineHeight: 1.14, fontWeight: 800, letterSpacing: "-.02em" }}>{j.role}</h2>
                <p style={{ margin: "2px 0 0", fontSize: paySize, fontWeight: 800, color: "#E2C472" }}>{j.pay}</p>
                {minimumLink(j)}
                {local ? <span style={{ fontSize: 12, fontWeight: 600, color: "#B9C6D3" }}>{local}</span> : null}
                <span style={{ height: 6, flex: "none" }} />
                {line(PIN, <span style={{ fontWeight: 800, color: "#fff" }}>{placeOf(j)}</span>, 14)}
                {employerLine(j, 14)}
              </>
            );
            return four ? (
              <article key={j.id} style={{ position: "relative", minWidth: 0, borderRadius: 24, overflow: "hidden", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.12)" }}>
                {cardGround(j, near)}
                <div style={{ position: "relative", height: "100%", boxSizing: "border-box", padding: 20, display: "flex", gap: 20 }}>
                  <div style={{ flex: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                    <div className="gd-pic4" style={{ position: "relative" }}>
                      {gridPic(j, 16, near)}
                    </div>
                    {minis(j)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
                    {head(22, 18)}
                    <span style={{ flex: 1, minHeight: 12 }} />
                    {deskActs(j, 0)}
                  </div>
                </div>
              </article>
            ) : (
              <article key={j.id} style={{ position: "relative", minWidth: 0, borderRadius: 28, overflow: "hidden", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.12)" }}>
                {cardGround(j, near)}
                <div style={{ position: "relative", height: "100%", boxSizing: "border-box", padding: 24, display: "flex", flexDirection: "column" }}>
                  <div className="gd-pic2" style={{ position: "relative", flex: "none", alignSelf: "center" }}>
                    {gridPic(j, 20, near)}
                  </div>
                  <div style={{ marginTop: 18, flex: 1, minHeight: 0, display: "flex", gap: 16 }}>
                    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                      {head(26, 22)}
                      {moreLines(j, 14)}
                      <span style={{ flex: 1, minHeight: 12 }} />
                      {deskActs(j, 0)}
                    </div>
                    {rounds(j)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {footFor(si)}
      </section>
    );
  };

  /** Board Check: the check card between the jobs, the whole screen whatever Per page says. */
  const deskFit = (i: number) => (
    <section key={`fit-${i}`} className="gl-slide" style={{ background: "radial-gradient(90% 80% at 50% 35%, #1E3A5C 0%, #050B12 72%)" }}>
      <div className="gd-cardl gd-shift" style={{ position: "absolute", right: 164, top: 112, bottom: 84, display: "flex", alignItems: "center", justifyContent: "center", gap: 72 }}>
        <div style={{ flex: "0 1 420px", minWidth: 300, display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ marginBottom: 8, fontSize: 12, fontWeight: 800, letterSpacing: ".14em", color: "#9FB0C1" }}>FROM GLIMT</span>
          {shown.slice(0, 3).map((pk) => (
            <button
              key={pk.id}
              type="button"
              onClick={() => setQuiz({ step: 0 })}
              aria-label={`Check if ${pk.title} fits you`}
              className="gl-unset"
              style={{ display: "flex", alignItems: "center", gap: 14, padding: 10, borderRadius: 18, background: "rgba(255,255,255,.07)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.1)" }}
            >
              <Thumb job={pk} size={64} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 800, lineHeight: 1.25 }}>{pk.title.split(" (")[0]}</span>
              <span style={{ flex: "none", height: 28, padding: "0 12px", borderRadius: 999, background: "rgba(226,196,114,.16)", color: "#E2C472", fontSize: 13, fontWeight: 800, display: "flex", alignItems: "center" }}>Fit: ?</span>
            </button>
          ))}
        </div>
        <div style={{ flex: "0 1 440px", minWidth: 320, display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#B9C6D3" }}>
            {(() => {
              const n = Math.max(1, Object.keys(seen).length);
              return `You have looked at ${n} ${n === 1 ? "job." : "jobs."}`;
            })()}
          </span>
          <h2 style={{ margin: "8px 0 0", fontSize: 44, lineHeight: 1.1, fontWeight: 800, letterSpacing: "-.02em" }}>Which of them can you apply for?</h2>
          <button type="button" onClick={() => setQuiz({ step: 0 })} className="gl-unset gl-btn gl-gold" style={{ marginTop: 28, width: 220, height: 44, borderRadius: 14, flex: "none" }}>
            Check in 5 clicks
          </button>
          <div style={{ marginTop: 18 }}>{deskLock("Scroll down for the next job")}</div>
        </div>
      </div>
    </section>
  );

  /** "Next job in 5 s" with the count in a ring while a card holds the feed (board Check), then the hint. */
  const deskLock = (after: string) =>
    lock > 0 ? (
      <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 700, color: "#DDE5EE" }}>
        <span style={{ width: 30, height: 30, borderRadius: "50%", boxShadow: "inset 0 0 0 2px #E2C472", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, color: "#E2C472" }}>{lock}</span>
        {`Next job in ${lock} s`}
      </span>
    ) : (
      <span className="gl-nudge" style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, color: "#DDE5EE" }}>
        <Svg d={CHEVRON} size={16} width={3} />
        {after}
      </span>
    );

  /** Board Story: Good to know, the picture on the left and the pages on the right. */
  const deskFacts = (afterJob: number, i: number) => {
    const story = factsFor(afterJob);
    const legal = story.legal?.legalCert ?? null;
    const total = story.pages.length + (legal != null ? 1 : 0);
    const pg = Math.min(page, total - 1);
    const isPay = legal != null && pg === 0;
    const fact = story.pages[legal != null ? pg - 1 : pg];
    const j = shown[afterJob];
    const bg = ["#3A3020", "#1E3A5C", "#2D2A44", "#1F3D33", "#3A2A24", "#2A3446", "#2E2A3C"][pg] ?? "#1E3A5C";
    const active = screens[index] && slotKey(screens[index], index) === `facts-${i}`;
    const turn = (d: 1 | -1) => (window.clearInterval(timers.current.page), setPage((p) => Math.max(0, Math.min(total - 1, p + d))));
    return (
      <section key={`facts-${i}`} className="gl-slide" style={{ background: `radial-gradient(90% 80% at 50% 35%, ${bg} 0%, #050B12 72%)`, transition: "background .6s" }}>
        <div className="gd-storyl gd-shift" style={{ position: "absolute", right: 120, top: 112, bottom: 84, display: "flex", alignItems: "center", justifyContent: "center", gap: 64 }}>
          {j?.photo && !j.advert ? (
            <div style={{ position: "relative", flex: "none", width: "min(480px, max(220px, calc(100vh - 420px)))", aspectRatio: "1 / 1" }}>
              <div aria-hidden="true" style={{ position: "absolute", left: "6%", top: "10%", width: "88%", height: "80%", borderRadius: "50%", background: "#8FA2B0", filter: "blur(80px)", opacity: 0.55 }} />
              <img src={j.photo} alt={j.title} style={{ position: "relative", width: "100%", height: "100%", objectFit: "contain", display: "block", borderRadius: 24, filter: "drop-shadow(0 18px 40px rgba(0,0,0,.45))" }} />
            </div>
          ) : null}
          <div style={{ flex: "0 1 500px", minWidth: 340, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", gap: 5 }}>
              {Array.from({ length: total }, (_, k) => (
                <span key={k} style={{ flex: 1, height: 3, borderRadius: 3, background: "rgba(255,255,255,.22)", overflow: "hidden" }}>
                  <span className={k === pg && active ? "gl-story" : ""} style={{ display: "block", height: "100%", width: k < pg ? "100%" : 0, background: "#fff" }} />
                </span>
              ))}
            </div>
            <span style={{ marginTop: 18, fontSize: 12, fontWeight: 800, letterSpacing: ".14em", color: "#DDE5EE" }}>FROM GLIMT · GOOD TO KNOW</span>
            <div key={pg} style={{ display: "flex", flexDirection: "column" }}>
              {isPay && story.legal ? (
                <>
                  <span className="gl-fact" style={{ marginTop: 22, fontSize: 13, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>
                    {story.legal.label.toUpperCase()} IN NORWAY
                  </span>
                  <h2 className="gl-fact" style={{ margin: "6px 0 0", fontSize: 40, lineHeight: 1.1, fontWeight: 800, letterSpacing: "-.02em" }}>
                    What would you earn?
                  </h2>
                  <div className="gl-fact" style={{ marginTop: 16, display: "flex", alignItems: "baseline", gap: 10 }}>
                    <span style={{ fontSize: 88, lineHeight: 0.95, fontWeight: 800, letterSpacing: "-.04em", color: "#F0D58A", textShadow: "0 0 34px rgba(226,196,114,.55)", fontVariantNumeric: "tabular-nums" }}>{(count ?? legal ?? 0).toFixed(2)}</span>
                    <span style={{ fontSize: 20, fontWeight: 800, color: "#F0D58A" }}>
                      NOK
                      <br />
                      <span style={{ fontSize: 14, fontWeight: 700, color: "#DDE5EE" }}>an hour</span>
                    </span>
                  </div>
                  <span className="gl-fact" style={{ marginTop: 14, fontSize: 16, lineHeight: 1.45, fontWeight: 600 }}>
                    The least you can be paid by law, with a trade certificate approved in Norway.
                  </span>
                  {story.legal.legalNoneYear != null && story.legal.legalNoneNew != null ? (
                    <span className="gl-fact" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.45, color: "#B9C6D3" }}>
                      {`Without one: ${story.legal.legalNoneYear.toFixed(2)} after a year in the trade, ${story.legal.legalNoneNew.toFixed(2)} when you are new.`}
                    </span>
                  ) : null}
                  <span className="gl-fact" style={{ marginTop: 12, fontSize: 12, lineHeight: 1.45, color: "#9FB0C1" }}>
                    Source: Regulation on general application of the collective agreement for building sites, FOR-2026-10-22-2234, section 4, in force 6 November 2026
                  </span>
                </>
              ) : fact ? (
                <>
                  <span className="gl-fact" style={{ marginTop: 22, width: 64, height: 64, borderRadius: 20, background: "rgba(226,196,114,.14)", boxShadow: "inset 0 0 0 1.5px rgba(226,196,114,.6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Svg d={fact.icon} size={30} />
                  </span>
                  <span className="gl-fact" style={{ marginTop: 18, fontSize: 13, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>
                    {fact.eyebrow}
                  </span>
                  <h2 className="gl-fact" style={{ margin: "6px 0 0", fontSize: 36, lineHeight: 1.12, fontWeight: 800, letterSpacing: "-.02em" }}>
                    {fact.title}
                  </h2>
                  <div className="gl-fact" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                    {fact.lines.map((ln) => (
                      <span key={ln} style={{ display: "flex", gap: 10, fontSize: 16, lineHeight: 1.45, color: "#DDE5EE" }}>
                        <span style={{ flex: "none", marginTop: 9, width: 6, height: 6, borderRadius: "50%", background: "#E2C472" }} />
                        {ln}
                      </span>
                    ))}
                  </div>
                  <span className="gl-fact" style={{ marginTop: 12, fontSize: 12, lineHeight: 1.45, color: "#9FB0C1" }}>
                    Source: {fact.source}
                  </span>
                </>
              ) : null}
            </div>
            <div style={{ marginTop: 24, display: "flex", alignItems: "center", gap: 16 }}>
              {pay.live ? (
                <button type="button" onClick={() => (window.clearInterval(timers.current.page), setPayOpen(true))} className="gl-unset gl-btn gl-gold" style={{ flex: "none", width: 200, height: 44, borderRadius: 14 }}>
                  Check my pay
                </button>
              ) : null}
              <button type="button" aria-label="Previous page" aria-disabled={pg === 0} onClick={() => turn(-1)} className="gl-unset" style={{ width: 44, height: 44, borderRadius: "50%", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.35)", display: "flex", alignItems: "center", justifyContent: "center", opacity: pg === 0 ? 0.4 : 1 }}>
                <Svg d="M15 18l-6-6 6-6" size={20} stroke="#fff" />
              </button>
              <button type="button" aria-label="Next page" aria-disabled={pg >= total - 1} onClick={() => turn(1)} className="gl-unset" style={{ width: 44, height: 44, borderRadius: "50%", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.35)", display: "flex", alignItems: "center", justifyContent: "center", opacity: pg >= total - 1 ? 0.4 : 1 }}>
                <Svg d="M9 18l6-6-6-6" size={20} stroke="#fff" />
              </button>
              {deskLock("Scroll down for the next job")}
            </div>
          </div>
        </div>
      </section>
    );
  };

  /** Board End: the end of the list. */
  const deskEnd = (
    <section key="end" className="gl-slide" style={{ background: "radial-gradient(90% 80% at 50% 35%, #4F6D8A 0%, #050B12 70%)" }}>
      <div className="gd-endl gd-shift" style={{ position: "absolute", right: 0, top: 112, bottom: 84, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <span style={{ width: 80, height: 80, borderRadius: "50%", background: "rgba(95,211,154,.16)", boxShadow: "inset 0 0 0 1.5px #5FD39A", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Svg d="M5 12l5 5L19 7" size={38} stroke="#5FD39A" width={2.6} />
        </span>
        <h2 style={{ margin: "24px 0 0", fontSize: 40, lineHeight: 1.15, fontWeight: 800, letterSpacing: "-.02em" }}>{filtered ? "You have seen every job for this choice" : "You have seen every job"}</h2>
        <p style={{ margin: "12px 0 0", width: 520, maxWidth: "100%", fontSize: 17, lineHeight: 1.5, color: "#C5D0DB" }}>{filtered ? "There are more jobs in other cities and roles." : "New jobs show up here first, marked New. With a profile, we show you the ones that might fit you"}</p>
        {filtered ? (
          <button type="button" onClick={() => clearAll()} className="gl-unset gl-btn gl-gold" style={{ marginTop: 28, width: 200, height: 44, borderRadius: 14, flex: "none" }}>
            Show all jobs
          </button>
        ) : (
          <a href={regHref} className="gl-btn gl-gold" style={{ marginTop: 28, width: 200, height: 44, borderRadius: 14, flex: "none" }}>
            Create a profile
          </a>
        )}
        <button type="button" onClick={() => toTop(true)} className="gl-unset" style={{ marginTop: 14, fontSize: 15, fontWeight: 700, color: "#DDE5EE", padding: 8 }}>
          Back to the first job
        </button>
      </div>
    </section>
  );

  const deskCounter = (() => {
    const s = screens[index];
    const last = Math.min(jobsUpTo, shown.length);
    const first = s?.kind === "jobs" && s.items.length > 1 ? jobsBefore(index) + 1 : last;
    return first < last ? `${first}-${last} of ${shown.length}` : `${last} of ${shown.length}`;
  })();
  const glass = { background: "rgba(13,27,42,.45)", WebkitBackdropFilter: "blur(12px)", backdropFilter: "blur(12px)" } as const;

  const desk = (
    <>
      <div
        ref={feedRef}
        className="gl-feed"
        onScroll={onScroll}
        style={{ position: "absolute", inset: 0, overflowY: lock > 0 ? "hidden" : "scroll", scrollSnapType: "y mandatory", scrollbarWidth: "none" }}
      >
        {screens.map((s, i) => {
          if (i > index + 20) return <section key={slotKey(s, i)} className="gl-slide" aria-hidden="true" />;
          if (s.kind === "jobs") {
            const js = jobsIn(s);
            if (!js.length) return null;
            return js.length === 1 && (perPage === 1 || js[0].video) ? deskOne(js[0], i) : deskGrid(js, i);
          }
          if (s.kind === "fit") return deskFit(i);
          return deskFacts(s.afterJob, i);
        })}
        {deskEnd}
      </div>

      <div style={{ position: "absolute", right: 40, top: "50%", marginTop: -56, zIndex: 3, display: "flex", flexDirection: "column", gap: 16 }}>
        <button type="button" aria-label="Previous job" aria-disabled={lock > 0} onClick={() => go(-1)} className="gl-unset gd-arrow">
          <Svg d="M6 15l6-6 6 6" size={22} stroke="#fff" />
        </button>
        <button type="button" aria-label="Next job" aria-disabled={lock > 0} onClick={() => go(1)} className="gl-unset gd-arrow">
          <Svg d={CHEVRON} size={22} stroke="#fff" />
        </button>
      </div>

      <header className="gd-head gd-shift" style={{ position: "absolute", right: 32, top: 20, zIndex: 4, display: "flex", flexDirection: "column", gap: 14, pointerEvents: "none" }}>
        <div style={{ height: 3, borderRadius: 3, background: "rgba(255,255,255,.22)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${shown.length ? (Math.min(jobsUpTo, shown.length) / shown.length) * 100 : 0}%`, background: "#E2C472", transition: "width .4s" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", pointerEvents: "auto" }}>
          <button type="button" onClick={onClose} className="gl-unset" style={{ ...glass, height: 44, padding: "0 16px 0 10px", borderRadius: 999, display: "flex", alignItems: "center", gap: 4, fontSize: 14, fontWeight: 700 }}>
            <Svg d="M15 18l-6-6 6-6" size={22} stroke="#fff" />
            Job list
          </button>
          <div style={{ ...glass, height: 44, padding: "0 18px", borderRadius: 999, display: "flex", alignItems: "center", gap: 9, boxSizing: "border-box" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#C9A84C", boxShadow: "0 0 10px #C9A84C" }} />
            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: ".02em" }}>Glimt</span>
            <GlimtBetaBadge onOpen={() => setBetaOpen(true)} />
            <span style={{ fontSize: 14, color: "#B9C6D3", fontWeight: 600 }}>{deskCounter}</span>
          </div>
          <PerPageSwitch value={perPage} onChange={setPerPage} style={glass} />
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap", pointerEvents: "auto" }}>
          {listChipItems.map((c) => (c.more ? (
            <button key={c.key} type="button" onClick={c.clear} className="gl-unset" style={{ display: "flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 12, fontWeight: 800 }}>
              {c.label}
            </button>
          ) : <Chip key={c.key} label={c.label} onClear={c.clear} />))}
          {filter.city ? <Chip label={filter.city} onClear={() => (setFilter((f) => ({ ...f, city: null })), setIndex(0), toTop())} /> : null}
          {fitOnly ? <Chip label="Might fit you" green onClear={() => (setFitOnly(false), setIndex(0), toTop())} /> : null}
          {filter.role ? <Chip label={roleLabelOf(jobs, filter.role)} onClear={() => (setFilter((f) => ({ ...f, role: null })), setIndex(0), toTop())} /> : null}
          {filter.industry ? <Chip label={filter.industry.charAt(0) + filter.industry.slice(1).toLowerCase()} onClear={() => (setFilter((f) => ({ ...f, industry: null })), setIndex(0), toTop())} /> : null}
        </div>
      </header>

      <GlimtRail open={railOpen} onOpenChange={setRailOpen} onJobs={() => toTop(true)} onFit={() => setQuiz({ step: 0 })} onPay={pay.live ? () => setPayOpen(true) : undefined} registerHref={regHref} signInHref={signInHref} />
    </>
  );

  return (
    <div className="glimt" role="region" aria-label="Glimt: jobs one at a time" data-rail={wide && railOpen ? "open" : undefined} style={{ position: "fixed", inset: 0, zIndex: 1000, overflow: "hidden", background: "#050B12", color: "#fff", fontFamily: "var(--font-sans), 'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <style>{GLIMT_CSS}</style>
      {wide ? desk : (
      <>
      <div
        ref={feedRef}
        className="gl-feed"
        onScroll={onScroll}
        {...swipe}
        // pan-y: the vertical scroll stays the browser's, a sideways move comes to the page (ORDER 957).
        style={{ position: "absolute", inset: 0, overflowY: lock > 0 ? "hidden" : "scroll", touchAction: lock > 0 ? "none" : "pan-y", scrollSnapType: "y mandatory", scrollbarWidth: "none" }}
      >
        {screens.map((s, i) => {
          // Pages of 20 ahead of the swipe: what lies further down is drawn when the person gets near it.
          if (i > index + 20) return <section key={slotKey(s, i)} className="gl-slide" aria-hidden="true" />;
          if (s.kind === "jobs") return shown[s.items[0]] ? jobSection(shown[s.items[0]], i) : null;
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
            <button type="button" onClick={() => clearAll()} className="gl-unset gl-btn gl-gold" style={{ marginTop: 26, width: "100%", height: 54, flex: "none" }}>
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
        <div className="gl-rail" data-card={cur.video ? undefined : ""} {...swipe} style={{ position: "absolute", right: 14, bottom: 136, zIndex: 3, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, ["--gl-rt" as string]: `${railTop}px` }}>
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
              <JobShareButton id={cur.id} title={cur.title} path={cur.href} place={cur.city} pay={cur.pay} className="gl-unset gl-railbtn" onCounted={onCounted} trigger={trigger} />
            );
          })()}
          {/* ORDER 959: Save needs no account; a visitor's save is kept for the visit. */}
          <button type="button" aria-label={saved(cur) ? "Saved" : "Save"} aria-pressed={saved(cur)} className="gl-unset gl-railbtn" data-gl-save="" onClick={(e) => onSave(cur, e.currentTarget)}>
            {railBtn(saveIcon(cur, <Svg d="M6 3h12v18l-6-4.5L6 21z" size={21} stroke="#fff" fill={saved(cur) ? "#fff" : "none"} />), saved(cur) ? "Saved" : "Save")}
          </button>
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
            <GlimtBetaBadge onOpen={() => setBetaOpen(true)} />
            <span style={{ fontSize: 13, color: "#B9C6D3", fontWeight: 600 }}>{`${Math.min(jobsUpTo, shown.length)} of ${shown.length}`}</span>
          </div>
          <button type="button" onClick={() => setFiltersOpen(true)} aria-label="Filters" className="gl-unset gl-glass" style={{ height: 40, padding: "0 14px", borderRadius: 999, display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 800 }}>
            <Svg d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4" size={16} stroke="#fff" width={2.2} />
            Filters
            {filterCount ? <span style={{ minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{filterCount}</span> : null}
          </button>
        </div>
        {chipList.length ? (
          // ORDER 951: the band is the 12 px the header leaves above it plus the chips' own lines; the
          // photo starts 8 px under its measured height (phoneContentTop), so no chip is ever on it.
          <div ref={chipsRef} data-testid="gl-chips" style={{ marginTop: -12, paddingTop: 12, pointerEvents: "none" }}>
            <div style={{ display: "flex", justifyContent: "flex-start", gap: 6, flexWrap: "wrap", pointerEvents: "auto" }}>
              {chipList.slice(0, chipsShown).map(phoneChip)}
              {chipsShown < chipList.length ? (
                <button type="button" onClick={() => setFiltersOpen(true)} aria-label={`${chipList.length - chipsShown} more filters, open Filters`} className="gl-unset gl-chip" style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 32, minWidth: 44, padding: "0 12px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 12, fontWeight: 800 }}>
                  {`+${chipList.length - chipsShown}`}
                </button>
              ) : null}
            </div>
            {/* The chips drawn once, unseen, to learn each one's width. */}
            <div ref={chipSizeRef} aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", pointerEvents: "none", display: "flex", gap: 6, whiteSpace: "nowrap" }}>
              {chipList.map(phoneChip)}
            </div>
          </div>
        ) : null}
      </header>
      </>
      )}

      {filtersOpen
        ? sheet(() => setFiltersOpen(false), "Filters", (
            <>
              <div style={{ fontSize: 18, fontWeight: 800, marginRight: wide ? 52 : 0 }}>Filters</div>
              {link.chips.length ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".08em", color: "#5B6B7B" }}>From the job list</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {link.chips.map((c) => (
                      <Chip key={c.key} label={c.label} onClear={() => (c.remove(), setFiltersOpen(false), setIndex(0), toTop())} />
                    ))}
                  </div>
                </div>
              ) : null}
              {(["industry", "role", "city"] as const).map((k) => (
                <button key={k} type="button" className="gl-unset gl-qprow" style={{ background: "#fff", color: "#0D1B2A" }} onClick={() => (setFiltersOpen(false), setQp(k))}>
                  <span>{{ industry: "Category", role: "Role", city: "City" }[k]}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: filter[k] ? "#8A6D1E" : "#5B6B7B" }}>{filter[k] ? (k === "industry" ? filter[k]!.charAt(0) + filter[k]!.slice(1).toLowerCase() : k === "role" ? roleLabelOf(jobs, filter[k]!) : filter[k]) : "All"}</span>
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
                <button type="button" onClick={clearAll} className="gl-unset" style={{ alignSelf: "center", fontSize: 14, fontWeight: 700, color: "#5B6B7B", padding: 6 }}>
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
              <div style={{ fontSize: 18, fontWeight: 800, marginRight: wide ? 52 : 0 }}>{{ role: "Choose a role", city: "Choose a city", industry: "Choose a category" }[qp]}</div>
              <input aria-label="Search" placeholder={{ role: "Search a role", city: "Search a city", industry: "Search a category" }[qp]} value={qpSearch} onChange={(e) => setQpSearch(e.target.value)} className="gl-input" />
              <div data-sheet-scroll="" style={{ maxHeight: 360, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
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

      {betaOpen
        ? sheet(
            () => setBetaOpen(false),
            "Glimt is in beta",
            <>
              <GlimtBetaBody onClose={() => setBetaOpen(false)} />
            </>,
            // Above the Details screen (7), like the sign-in window.
            8,
          )
        : null}

      {/* ORDER 959: the first save of a visit, in the words and look of the approved board (Phone-first-save-window). */}
      {askSave ? <VisitSaveWindow wide={wide} regHref={regHref} signInHref={signInHref} onClose={() => setAskSave(false)} /> : null}

      {note ? <SavedNote key={note.n} text={note.text} find={notePlace} onDone={() => setNote(null)} /> : null}

      {quiz
        ? sheet(
            () => setQuiz(null),
            "Job finder",
            quiz.step < 5 ? (
              <>
                <div style={{ display: "flex", gap: 6, ...(wide ? { marginRight: 52, marginTop: 12 } : null) }}>
                  {QS.map((_, k) => (
                    <span key={k} style={{ flex: 1, height: 4, borderRadius: 4, background: k <= quiz.step ? "#C9A84C" : "#DCE1E6" }} />
                  ))}
                </div>
                <div style={{ fontSize: wide ? 26 : 22, lineHeight: 1.2, fontWeight: 800 }}>{quiz.list ? "Which trade?" : QS[quiz.step]}</div>
                {quiz.list ? <input aria-label="Search a trade" placeholder="Search a trade" value={quiz.search ?? ""} onChange={(e) => setQuiz({ ...quiz, search: e.target.value })} className="gl-input" /> : null}
                <div data-sheet-scroll="" style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: quiz.list ? 360 : "none", overflowY: "auto" }}>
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
                <div style={{ fontSize: wide ? 26 : 24, lineHeight: 1.2, fontWeight: 800, marginRight: wide ? 52 : 0 }}>
                  {!result.hasTrade
                    ? `No ${fitAns.trade} job here yet`
                    : result.n === 0
                      ? "None of the jobs here fit you yet"
                      : result.n === 1
                        ? `1 of the ${result.rows.length} ${fitAns.trade} ${result.rows.length === 1 ? "job" : "jobs"} here might fit you`
                        : `${result.n} of the ${result.rows.length} ${fitAns.trade} jobs here might fit you`}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {answerPills(fitAns).map((p) => (
                    <span key={p} className="gl-pill" style={wide ? { height: 28, padding: "0 12px", background: "#E4E8EC", fontSize: 13 } : undefined}>
                      {p}
                    </span>
                  ))}
                </div>
                {result.hasTrade ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {result.rows.map(({ j, tag }) => (
                      <div key={j.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: 8, borderRadius: 14, background: "#fff", boxShadow: "0 0 0 1px rgba(13,27,42,.06)" }}>
                        <Thumb job={j} size={44} />
                        <span style={{ flex: 1, minWidth: 0, fontSize: wide ? 15 : 14, fontWeight: 800 }}>{j.title.split(" (")[0]}</span>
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
                            background: tag === "fits" ? "#DDF3E6" : tag === "other_trade" ? (wide ? "#E4E8EC" : "#EEF1F4") : "#FBF3DC",
                            color: tag === "fits" ? "#1F5C3A" : tag === "other_trade" ? (wide ? "#4A5968" : "#5B6B7B") : "#8A6D1E",
                          }}
                        >
                          {FIT_TAG_TEXT[tag]}
                        </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
                <div style={{ fontSize: wide ? 14 : 13, lineHeight: 1.45, color: wide ? "#4A5968" : "#5B6B7B" }}>
                  {!result.hasTrade
                    ? "Firms also send us requests that are not on the site. With a profile in your trade, you can be presented when a request fits you."
                    : fitAns.language === "neither"
                      ? "The jobs here need English or Norwegian. With a profile, we show you the new jobs that might fit you."
                      : "With a profile, we show you the new jobs that might fit you."}
                </div>
                {wide ? (
                  // Board Result: the two steps side by side, Create my profile in navy.
                  <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
                    <a href={`${REG}?source=glimt&check=${encodeURIComponent(encodeCheck(fitAns))}`} className="gl-btn" style={{ flex: "1 1 0", maxWidth: 248, height: 48, borderRadius: 14, fontSize: 15, background: "#0D1B2A", color: "#fff" }}>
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
                        style={{ flex: "1 1 0", maxWidth: 248, height: 48, borderRadius: 14, fontSize: 15, background: "#fff", boxShadow: "inset 0 0 0 1.5px #0D1B2A", color: "#0D1B2A" }}
                      >
                        {result.n === 1 ? "Show the job that might fit" : `Show the ${result.n} that might fit`}
                      </button>
                    ) : null}
                  </div>
                ) : (
                <a href={`${REG}?source=glimt&check=${encodeURIComponent(encodeCheck(fitAns))}`} className="gl-btn" style={{ background: "#1F7A4D", color: "#fff", height: 54 }}>
                  Create my profile
                </a>
                )}
                {result.n > 0 && !wide ? (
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
                <button type="button" onClick={() => setQuiz(null)} className="gl-unset" style={{ alignSelf: "center", fontSize: 14, fontWeight: 700, color: wide ? "#4A5968" : "#5B6B7B", padding: 6 }}>
                  Keep looking
                </button>
              </>
            ) : null,
            8,
            quiz.step < 5 ? 520 : 560,
          )
        : null}

      {payOpen && pay.live ? <GlimtPayWindow href={payHref} onClose={() => (setPayOpen(false), setPayTrade(null))} /> : null}

      {details && wide ? (
        details.advert ? (
          <GlimtDeskPublicDetails
            job={details}
            advert={adverts[details.advert.id]}
            check={fitAns ? encodeCheck(fitAns) : null}
            onBack={() => setDetails(null)}
            onSave={(el?: HTMLElement, swipe?: boolean) => saveJob(details, el, swipe)}
            saved={saved(details)}
            liked={Boolean(liked[details.id])}
            likes={likeOf(details)}
            views={viewsOf(details)}
            shares={sharesOf(details)}
            onLike={() => toggleLike(details)}
            share={(className, trigger) => shareBtn(details, className, trigger)}
          />
        ) : (
          <GlimtDeskDetails
            job={details}
            pay={pay}
            check={fitAns ? encodeCheck(fitAns) : null}
            onBack={() => setDetails(null)}
            onSave={(el?: HTMLElement, swipe?: boolean) => saveJob(details, el, swipe)}
            saved={saved(details)}
            liked={Boolean(liked[details.id])}
            likes={likeOf(details)}
            views={viewsOf(details)}
            shares={sharesOf(details)}
            onLike={() => toggleLike(details)}
            share={(className, trigger) => shareBtn(details, className, trigger)}
          />
        )
      ) : details?.advert ? (
        <GlimtPublicDetails
          job={details}
          advert={adverts[details.advert.id]}
          check={fitAns ? encodeCheck(fitAns) : null}
          onBack={() => setDetails(null)}
          onSave={(el?: HTMLElement, swipe?: boolean) => saveJob(details, el, swipe)}
          saved={saved(details)}
          liked={Boolean(liked[details.id])}
          likes={likeOf(details)}
          views={viewsOf(details)}
          shares={sharesOf(details)}
          onLike={() => toggleLike(details)}
          onShared={onShared(details)}
        />
      ) : details ? <GlimtDetails job={details} pay={pay} check={fitAns ? encodeCheck(fitAns) : null} onBack={() => setDetails(null)} onSave={(el?: HTMLElement, swipe?: boolean) => saveJob(details, el, swipe)} saved={saved(details)} liked={Boolean(liked[details.id])} likes={likeOf(details)} views={viewsOf(details)} shares={sharesOf(details)} onLike={() => toggleLike(details)} onShared={onShared(details)} /> : null}
    </div>
  );
}

/**
 * ORDER 959: the window of a visitor's first save in a visit, in the words and look of the approved board
 * (Phone-first-save-window, Main-first-save-window). It replaces the sheet "Sign in to save". Create profile is the
 * registration with source=glimt and the check answers, Sign in the sign-in the feed uses, Not now closes.
 */
export function VisitSaveWindow({ wide, regHref, signInHref, onClose }: { wide: boolean; regHref: string; signInHref: string; onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gl-visit-save"
      onClick={(e) => (e.target === e.currentTarget ? onClose() : undefined)}
      onKeyDown={(e) => (e.key === "Escape" ? onClose() : undefined)}
      style={{ position: "absolute", inset: 0, zIndex: 8, background: "rgba(5,11,18,.72)", display: "flex", alignItems: wide ? "center" : "flex-end", justifyContent: "center", padding: 16, boxSizing: "border-box" }}
    >
      <div style={{ width: "100%", maxWidth: 420, boxSizing: "border-box", background: "#fff", color: "#0D1B2A", borderRadius: 22, padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ flex: "none", width: 44, height: 44, borderRadius: 14, background: "#FBF3DC", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Svg d={BOOKMARK} size={22} stroke="#8A6D1E" />
          </span>
          <span id="gl-visit-save" style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.25 }}>
            Sign in to save
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#3D4A58" }}>Sign in or create a free profile, and the jobs you save stay in it.</p>
        <a href={regHref} className="gl-unset" style={{ height: 52, borderRadius: 16, fontWeight: 800, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", background: "#0D1B2A", color: "#fff" }}>
          Create profile
        </a>
        <a href={signInHref} className="gl-unset" style={{ height: 52, borderRadius: 16, fontWeight: 800, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", boxShadow: "inset 0 0 0 1.5px #0D1B2A", color: "#0D1B2A" }}>
          Sign in
        </a>
        <button type="button" autoFocus onClick={() => onClose()} className="gl-unset" style={{ alignSelf: "center", fontSize: 14, fontWeight: 700, color: "#5B6B7B", padding: 6 }}>
          Not now
        </button>
      </div>
    </div>
  );
}

/** ORDER 959: how long the saved message stays on the photo (the boards: about 2.6 seconds). */
export const SAVED_NOTE_MS = 2600;

/**
 * ORDER 959: the short gold message after a save ("Saved for this visit", or "Saved. Find it in your profile"
 * for a signed-in candidate), in the centre of the photo in view, as drawn in Phone-saved-message and
 * Main-saved-message. It follows the photo while the page turns, and is a status message for screen readers.
 */
export function SavedNote({ text, find, onDone }: { text: string; find: () => DOMRect | null; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const findRef = useRef(find);
  const doneRef = useRef(onDone);
  useEffect(() => {
    findRef.current = find;
    doneRef.current = onDone;
  });
  useEffect(() => {
    let raf = 0;
    const place = () => {
      const el = ref.current;
      const host = el?.offsetParent?.getBoundingClientRect();
      const r = findRef.current();
      if (el && host && r) {
        el.style.left = `${r.left + r.width / 2 - host.left}px`;
        el.style.top = `${r.top + r.height / 2 - host.top}px`;
      }
      raf = window.requestAnimationFrame(place);
    };
    place();
    const t = window.setTimeout(() => doneRef.current(), SAVED_NOTE_MS);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, []);
  return (
    <div ref={ref} role="status" className="gl-note" style={{ position: "absolute", left: "50%", top: "40%", transform: "translate(-50%,-50%)", zIndex: 9, height: 44, padding: "0 18px 0 14px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", display: "flex", alignItems: "center", gap: 8, fontSize: 14.5, fontWeight: 800, whiteSpace: "nowrap", boxShadow: "0 10px 30px rgba(0,0,0,.45)", pointerEvents: "none" }}>
      <Svg d="M20 6 9 17l-5-5" size={18} stroke="#0D1B2A" width={3} />
      {text}
    </div>
  );
}

/** One chip of the phone's band; "more" is the gold "+N more" that opens Filters instead of clearing. */
type PhoneChip = { key: string; label: string; green: boolean; clear: () => void; more?: boolean };

function phoneChip(c: PhoneChip) {
  return c.more ? (
    <button key={c.key} type="button" onClick={c.clear} aria-label={`${c.label.slice(1)} filters from the job list, open Filters`} className="gl-unset gl-chip" style={{ display: "flex", alignItems: "center", height: 32, padding: "0 12px", flex: "none", whiteSpace: "nowrap", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 12, fontWeight: 800 }}>
      {c.label}
    </button>
  ) : (
    <Chip key={c.key} label={c.label} green={c.green} onClear={c.clear} phone />
  );
}

/**
 * ORDER 955, board Main: the one Filters button in the job frame on a computer, and the list it opens under
 * itself (City, Role, Industry, Might fit). A second press, Escape or a press outside closes it.
 */
export function DeskFilters({
  open,
  count,
  rows,
  fit,
  fromList,
  onToggle,
  onClose,
}: {
  open: boolean;
  count: number;
  rows: Array<{ key: string; label: string; value: string; onPress: () => void }>;
  fit: { on: boolean; onPress: () => void };
  fromList: Array<{ key: string; label: string; onClear: () => void }>;
  onToggle: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return (
    <div ref={ref} data-testid="gd-filters" style={{ position: "relative", alignSelf: "flex-start", height: 44, marginBottom: 22, zIndex: 6, display: "flex" }}>
      <button type="button" aria-label="Filters" aria-haspopup="dialog" aria-expanded={open} onClick={onToggle} className="gl-unset" style={{ background: "rgba(13,27,42,.45)", WebkitBackdropFilter: "blur(12px)", backdropFilter: "blur(12px)", height: "100%", padding: "0 16px", borderRadius: 999, display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700 }}>
        <Svg d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4" size={16} stroke="#fff" width={2.2} />
        Filters
        {count ? <span style={{ minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{count}</span> : null}
      </button>
      {open ? (
        <div role="dialog" aria-label="Filters" style={{ position: "absolute", left: 0, top: 54, width: 300, boxSizing: "border-box", background: "#F4F6F8", color: "#0D1B2A", borderRadius: 18, padding: 12, display: "flex", flexDirection: "column", gap: 8, boxShadow: "0 24px 60px rgba(0,0,0,.55)" }}>
          {fromList.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "2px 2px 4px" }}>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".08em", color: "#5B6B7B" }}>From the job list</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {fromList.map((c) => (
                  <Chip key={c.key} label={c.label} onClear={c.onClear} />
                ))}
              </div>
            </div>
          ) : null}
          {rows.map((r) => (
            <button key={r.key} type="button" className="gl-unset gl-qprow" style={{ background: "#fff", color: "#0D1B2A", cursor: "pointer" }} onClick={r.onPress}>
              <span>{r.label}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, color: r.value === "All" ? "#5B6B7B" : "#8A6D1E" }}>
                {r.value}
                <Svg d="M9 6l6 6-6 6" size={16} stroke="#5B6B7B" width={2.6} />
              </span>
            </button>
          ))}
          <button type="button" role="switch" aria-checked={fit.on} className="gl-unset gl-qprow" style={{ background: "#fff", color: "#0D1B2A", cursor: "pointer" }} onClick={fit.onPress}>
            <span>Might fit</span>
            <span aria-hidden="true" style={{ position: "relative", width: 44, height: 26, borderRadius: 13, background: fit.on ? "#5FD39A" : "#D5DCE3", transition: "background .2s" }}>
              <span style={{ position: "absolute", top: 3, left: fit.on ? 21 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(13,27,42,.3)", transition: "left .2s" }} />
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Chip({ label, onClear, green = false, phone = false }: { label: string; onClear: () => void; green?: boolean; phone?: boolean }) {
  return (
    <button type="button" onClick={onClear} aria-label={`Clear ${label}`} className={phone ? "gl-unset gl-chip" : "gl-unset"} style={{ display: "flex", alignItems: "center", gap: 6, height: phone ? 32 : 30, padding: "0 10px", ...(phone ? { whiteSpace: "nowrap", flex: "none" } : null), borderRadius: 999, background: green ? "#DDF3E6" : "#E2C472", color: green ? "#1F5C3A" : "#0D1B2A", fontSize: 12, fontWeight: 800 }}>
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
/** The advert's own record for Details, read once a visit by the job's slug (phone and computer alike). */
function useGlimtAdvert(job: GlimtJob): GlimtAdvert | "loading" | "missing" {
  const [advert, setAdvert] = useState<GlimtAdvert | "loading" | "missing">(() => (job.slug ? (ADVERTS.get(job.slug) ?? "loading") : "missing"));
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
  return advert;
}

/** What Details shows of our own job, the same on the phone and on a computer: the video, the key facts, the chips. */
function detailsData(job: GlimtJob, pay: GlimtPayFacts, advert: GlimtAdvert | "loading" | "missing") {
  const local = payInEuro(job.hourly, pay);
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
        {placeOf(job)}
        <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(placeOf(job))}`} target="_blank" rel="noopener noreferrer" style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#8A6D1E" }}>
          Open the map
        </a>
      </>,
    ],
    ["Hours", job.hours],
    // DEV-2D33R2: Contract is the contract type (the advert's, once read), never who employs.
    ["Contract", full?.employment ?? job.contract],
    ["Employer", job.employer],
    ["Rotation", job.rotation],
    ["Shift", job.shift],
    ["Housing", job.housing],
    ["Travel", job.travel],
    ["Start", full?.start ?? null],
    ["Posted", job.posted ? new Date(job.posted).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null],
  ];
  // The job page's chips: the certificates and every skill once the advert is read, the list's skills until then.
  const certificates = full?.certificates ?? [];
  const skills = full ? full.skills : job.needs;
  const chips = [...new Set([...certificates, ...skills])];
  return { full, embed, rows, certificates, chips };
}

export function GlimtDetails({ job, pay, check, onBack, onSave, saved = false, liked, likes, views, shares, onLike, onShared }: { job: GlimtJob; pay: GlimtPayFacts; check: string | null; onBack: () => void; onSave: (el?: HTMLElement, swipe?: boolean) => void; saved?: boolean; liked: boolean; likes: number; views: number; shares: number; onLike: () => void; onShared: () => void }) {
  const [play, setPlay] = useState(false);
  const advert = useGlimtAdvert(job);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { full, embed, rows, certificates, chips } = detailsData(job, pay, advert);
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
            else onSave(undefined, true);
          }
        }}
        className="gl-details"
        style={{ position: "absolute", inset: 0, zIndex: 7, background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <div className="gl-dscroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <div className="gl-dhead" data-gl-pic-details="" style={{ position: "relative", flex: "none", height: 300, background: "#050B12", overflow: "hidden" }}>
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
            <GlimtCourse id={job.id} needed={job.norwegianRequired === true} />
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
              {job.certificate}. Open to EU and EEA citizens with a passport or national ID card.
            </p>
          </div>
        </div>
        <div className="gl-drail" style={{ position: "absolute", right: 14, top: 30, zIndex: 2, display: "flex", flexDirection: "column", gap: 10, alignItems: "center", color: "#fff" }}>
          <span role="img" aria-label={`${views} views`} className="gl-dround">
            <svg aria-hidden="true" viewBox="0 0 24 24" style={{ width: 20, height: 20, fill: "none", stroke: "#fff", strokeWidth: 2 }}>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <small>{views}</small>
          </span>
          <button type="button" aria-label="Like" aria-pressed={liked} onClick={onLike} className="gl-unset gl-dround">
            <Svg d={HEART} size={20} stroke={liked ? "#FF4D6D" : "#fff"} fill={liked ? "#FF4D6D" : "none"} width={1.8} />
            <small>{likes}</small>
          </button>
          <JobShareButton id={job.id} title={job.title} path={job.href} place={job.city} pay={job.pay} className="gl-unset gl-dround" onCounted={onShared} trigger={<><Svg d="M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4" size={20} stroke="#fff" /><small>{shares}</small></>} />
          <button type="button" aria-label={saved ? "Saved" : "Save"} aria-pressed={saved} data-gl-save="" onClick={(e) => onSave(e.currentTarget)} className="gl-unset gl-dround">
            <Svg d="M6 3h12v18l-6-4.5L6 21z" size={20} stroke="#fff" fill={saved ? "#fff" : "none"} />
          </button>
        </div>
        <div className="gl-dbar" style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2, padding: "12px 18px 22px", background: "linear-gradient(180deg, rgba(244,242,238,0), #F4F2EE 30%)" }}>
          <GlimtApply job={job} check={check} tall />
        </div>
      </div>
    </>
  );
}

/** What Details shows of a public advert, the same on the phone and on a computer. */
function publicDetailsData(job: GlimtJob, advert: GlimtMarketAdvert | "missing" | undefined) {
  const t = MARKET_TEXTS.en;
  const full = advert && advert !== "missing" ? advert : null;
  const closed = full?.state === "closed";
  const where = placeOf(job);
  const rows: Array<[string, ReactNode, string[]]> = [
    // ORDER 962: an advert without pay reads as the card does, under the row's own "Pay" label.
    [t.pay, job.advert && !job.advert.payStated ? GLIMT_PAY_AGREED.replace(/^Pay: /, "") : (full?.pay ?? job.pay), []],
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
  return { full, closed, rows };
}

/**
 * ORDER 860, DO 5: Details of a public advert, in Glimt and complete, without a second screen. The
 * same panel as our own jobs' Details, with what the market job page shows for the advert: its pay,
 * where, the employer as the page names it, the Key facts rows, and the advert's words in English
 * (the stored translation, with its note and the link to the source), then Recommend me. The
 * record is read once in the visit (loadGlimtMarketAdvert); until it arrives the panel says so.
 */
export function GlimtPublicDetails({
  job,
  advert,
  check,
  onBack,
  onSave,
  saved,
  liked,
  likes,
  views,
  shares,
  onLike,
  onShared,
}: {
  job: GlimtJob;
  advert: GlimtMarketAdvert | "missing" | undefined;
  check: string | null;
  onBack: () => void;
  onSave: (el?: HTMLElement, swipe?: boolean) => void;
  saved: boolean;
  liked: boolean;
  likes: number;
  views: number;
  shares: number;
  onLike: () => void;
  onShared: () => void;
}) {
  const t = MARKET_TEXTS.en;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pub = job.advert!;
  const { full, closed, rows } = publicDetailsData(job, advert);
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
            else onSave(undefined, true);
          }
        }}
        className="gl-details"
        style={{ position: "absolute", inset: 0, zIndex: 7, background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <div className="gl-dscroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <div className="gl-dhead" data-gl-pic-details="" style={{ position: "relative", flex: "none", height: 300, background: "#050B12", overflow: "hidden" }}>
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
            <GlimtCourse id={job.id} needed={job.norwegianRequired === true} />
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
                {/* His rule, 11 December 2026: notices like this at the bottom, never at the top. */}
                {full.translated ? (
                  <p style={{ margin: "10px 0 0", fontSize: 13, lineHeight: 1.45, color: "#5B6B7B" }}>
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
        <div className="gl-drail" style={{ position: "absolute", right: 14, top: 30, zIndex: 2, display: "flex", flexDirection: "column", gap: 10, alignItems: "center", color: "#fff" }}>
          <span role="img" aria-label={`${views} views`} className="gl-dround">
            <svg aria-hidden="true" viewBox="0 0 24 24" style={{ width: 20, height: 20, fill: "none", stroke: "#fff", strokeWidth: 2 }}>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <small>{views}</small>
          </span>
          <button type="button" aria-label="Like" aria-pressed={liked} onClick={onLike} className="gl-unset gl-dround">
            <Svg d={HEART} size={20} stroke={liked ? "#FF4D6D" : "#fff"} fill={liked ? "#FF4D6D" : "none"} width={1.8} />
            <small>{likes}</small>
          </button>
          <GlimtMarketShare job={job} className="gl-unset gl-dround" onCounted={onShared} trigger={<><Svg d="M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4" size={20} stroke="#fff" /><small>{shares}</small></>} />
          <button type="button" aria-label={saved ? "Saved" : "Save"} aria-pressed={saved} data-gl-save="" onClick={(e) => onSave(e.currentTarget)} className="gl-unset gl-dround">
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

/**
 * ORDER 950: the address Glimt frames for Check my pay. frame=1 tells the pay page it is drawn inside
 * Glimt, so it leaves out the site's own header and footer under Glimt's close button.
 */
export function payFrameHref(slug: string | null | undefined): string {
  return slug ? `/info-salary/${encodeURIComponent(slug)}?frame=1` : "/info-salary?frame=1";
}

/** Marks the pay check's own page; a frame that loaded anything else (a refusal, a 404, a network error) failed. */
export const PAY_FRAME_MARK = "data-pay-check";

/** How long the pay window waits for the frame before it says the pay check could not be opened. */
const PAY_FRAME_WAIT_MS = 15000;

/** ORDER 950: true when the frame holds the pay check itself, read on the frame's load (same site only). */
export function payFrameShowsPayCheck(frame: HTMLIFrameElement | null): boolean {
  try {
    return Boolean(frame?.contentDocument?.querySelector(`[${PAY_FRAME_MARK}]`));
  } catch {
    // A page the browser refused or replaced with its own error is not readable from here.
    return false;
  }
}

/**
 * What a load of the pay frame means (18 December 2026): the pay check itself;
 * a page the visitor went on to from it (a job, sign up), which opens in the
 * whole window instead of the frame; or a frame that never showed the pay
 * check, which failed. A job pressed in the pay check said "could not be
 * opened" because every later load of the frame was read as a failure.
 */
export function payFrameLoad(frame: HTMLIFrameElement | null, payCheckShownBefore: boolean): { kind: "ok" } | { kind: "left"; href: string } | { kind: "failed" } {
  if (payFrameShowsPayCheck(frame)) return { kind: "ok" };
  if (!payCheckShownBefore) return { kind: "failed" };
  try {
    const href = frame?.contentWindow?.location.href ?? "";
    return href && href !== "about:blank" ? { kind: "left", href } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/**
 * A job or any other page pressed inside the pay check is refused by the browser when it loads in the
 * frame (those pages allow no framing), so its address cannot be read afterwards. The press is caught
 * while the pay check is still shown and the page opens in the whole window instead.
 */
export function payFrameCatchLinks(frame: HTMLIFrameElement | null, open: (href: string) => void): void {
  try {
    const doc = frame?.contentDocument;
    if (!doc) return;
    doc.addEventListener("click", (e) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (a.target && a.target !== "_self") return;
      const url = new URL(a.href, doc.baseURI);
      if (url.origin !== window.location.origin || url.pathname.startsWith("/info-salary")) return;
      e.preventDefault();
      open(url.href);
    });
  } catch {
    // A frame that cannot be read keeps the failed state.
  }
}

/** ORDER 950: what the pay window shows when the frame could not be loaded: one line and the same address in a new tab. */
export function GlimtPayFailed({ href }: { href: string }) {
  return (
    <div role="alert" style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: 24, textAlign: "center" }}>
      <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "#fff" }}>The pay check could not be opened</p>
      <a href={href} target="_blank" rel="noopener" className="gl-unset gl-btn gl-gold" style={{ flex: "none", height: 48, padding: "0 22px", display: "inline-flex", alignItems: "center" }}>
        Open in a new tab
      </a>
    </div>
  );
}

/** Check my pay: the pay check in a frame over the feed, with the close button back to the same job. */
function GlimtPayWindow({ href, onClose }: { href: string; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "ok" | "failed">("loading");
  const shown = useRef(false);
  useEffect(() => {
    if (state !== "loading") return;
    const t = window.setTimeout(() => setState("failed"), PAY_FRAME_WAIT_MS);
    return () => window.clearTimeout(t);
  }, [state]);
  // The new tab opens the page itself, with the site around it.
  const tabHref = href.replace(/[?&]frame=1$/, "");
  return (
    <div role="dialog" aria-label="Check my pay" style={{ position: "absolute", inset: 0, zIndex: 9, background: "#0D1B2A" }}>
      {state === "failed" ? (
        <GlimtPayFailed href={tabHref} />
      ) : (
        <iframe
          ref={frame}
          src={href}
          title="Check my pay"
          onLoad={() => {
            const load = payFrameLoad(frame.current, shown.current);
            if (load.kind === "ok") {
              shown.current = true;
              payFrameCatchLinks(frame.current, (to) => window.location.assign(to));
            }
            if (load.kind === "left") window.location.assign(load.href);
            else setState(load.kind);
          }}
          onError={() => setState("failed")}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block" }}
        />
      )}
      <button type="button" onClick={onClose} aria-label="Back to the jobs" className="gl-unset" style={{ position: "absolute", right: 14, top: 14, width: 40, height: 40, borderRadius: "50%", background: "rgba(13,27,42,.75)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Svg d="M6 6l12 12M18 6L6 18" size={18} stroke="#fff" width={2.6} />
      </button>
    </div>
  );
}

/** The entries of the left rail for a visitor, in the order of board Menu. */
export const VISITOR_RAIL = ["Jobs", "Do you fit?", "Check my pay", "Create a profile", "Sign in"] as const;

/**
 * The left rail on a computer (boards Main and Menu): 72 px of icons, 272 px with the names while
 * the mouse or the keyboard is on it, and the screen beside it moves right (the root's data-rail).
 * For a visitor: Jobs (here), Do you fit? (the check), Check my pay (the pay check), and at the
 * bottom Create a profile (gold, to the registration with source glimt) and Sign in. Without onPay
 * (the pay check does not answer this visitor, DEV-SBY7V8) Check my pay is left out.
 */
export function GlimtRail({
  open,
  onOpenChange,
  onJobs,
  onFit,
  onPay,
  registerHref,
  signInHref,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onJobs: () => void;
  onFit: () => void;
  onPay?: () => void;
  registerHref: string;
  signInHref: string;
}) {
  const item = { flex: "none", height: 44, borderRadius: 14, display: "flex", alignItems: "center", gap: 14, padding: "0 12px", textDecoration: "none", fontSize: 15, fontWeight: 700, color: "#fff", boxSizing: "border-box", cursor: "pointer" } as const;
  const [jobs, fit, pay, create, signIn] = VISITOR_RAIL;
  return (
    <nav
      aria-label="Glimt menu"
      data-open={open ? "" : undefined}
      className="gd-rail"
      onMouseEnter={() => onOpenChange(true)}
      onMouseLeave={() => onOpenChange(false)}
      onFocus={() => onOpenChange(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onOpenChange(false);
      }}
      style={{ position: "absolute", zIndex: 5, left: 0, top: 0, bottom: 0, width: 72, boxSizing: "border-box", padding: "84px 12px 20px", overflow: "hidden", background: "rgba(5,11,18,.5)", WebkitBackdropFilter: "blur(16px)", backdropFilter: "blur(16px)", boxShadow: "inset -1px 0 0 rgba(255,255,255,.1)", display: "flex", flexDirection: "column", gap: 4 }}
    >
      <button type="button" aria-label={jobs} aria-current="page" onClick={onJobs} className="gl-unset" style={{ ...item, color: "#E2C472", background: "rgba(226,196,114,.16)" }}>
        <Svg d="M3 8h18v12H3zM8 8V5h8v3" size={24} />
        <span className="gd-name">{jobs}</span>
      </button>
      <button type="button" aria-label={fit} onClick={onFit} className="gl-unset" style={item}>
        <Svg d="M5 12l5 5L19 7" size={24} stroke="#fff" />
        <span className="gd-name">{fit}</span>
      </button>
      {onPay ? (
        <button type="button" aria-label={pay} onClick={onPay} className="gl-unset" style={item}>
          <Svg d="M4 19h16M7 16V9M12 16V5M17 16v-4" size={24} stroke="#fff" />
          <span className="gd-name">{pay}</span>
        </button>
      ) : null}
      <span style={{ flex: 1 }} />
      <a href={registerHref} aria-label={create} style={{ ...item, background: "linear-gradient(180deg, #D8B95C, #C9A84C)", color: "#0D1B2A", fontWeight: 800 }}>
        <Svg d="M9 12a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M19 8v6M16 11h6" size={24} stroke="#0D1B2A" width={2.2} />
        <span className="gd-name">{create}</span>
      </a>
      <a href={signInHref} aria-label={signIn} style={item}>
        <Svg d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" size={24} stroke="#fff" />
        <span className="gd-name">{signIn}</span>
      </a>
    </nav>
  );
}

/** Per page 1, 2 or 4 (top right of boards Main, Two and Four). */
export function PerPageSwitch({ value, onChange, style }: { value: PerPage; onChange: (n: PerPage) => void; style?: CSSProperties }) {
  return (
    <div role="group" aria-label="Jobs per page" style={{ ...style, height: 44, padding: "0 4px 0 14px", borderRadius: 999, display: "flex", alignItems: "center", gap: 6, boxSizing: "border-box" }}>
      <span style={{ marginRight: 4, fontSize: 13, fontWeight: 600, color: "#B9C6D3" }}>Per page</span>
      {([1, 2, 4] as const).map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} per page`}
          aria-pressed={value === n}
          onClick={() => onChange(n)}
          className="gl-unset"
          style={{ width: 40, height: 36, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800, color: value === n ? "#0D1B2A" : "#fff", background: value === n ? "#E2C472" : "transparent" }}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/** A job's video in the picture's place on a computer (board Video): still until its button is pressed. */
function DeskVideo({ src, poster, framed, onDoubleClick }: { src: string; poster: string; framed: boolean; onDoubleClick: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <div onDoubleClick={onDoubleClick} style={{ position: "relative", width: "100%", height: "100%" }}>
      <video
        ref={ref}
        src={src}
        poster={poster || undefined}
        playsInline
        preload="metadata"
        controls={playing}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        style={{ position: "relative", width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: 24, background: "#0D1B2A", filter: "drop-shadow(0 18px 40px rgba(0,0,0,.45))", ...(framed ? { outline: "2px solid #E2C472", outlineOffset: -2 } : null) }}
      />
      {playing ? null : (
        <button
          type="button"
          aria-label="Play the video of the job"
          onClick={() => void ref.current?.play().catch(() => undefined)}
          className="gl-unset"
          style={{ position: "absolute", left: "50%", top: "50%", width: 88, height: 88, margin: "-44px 0 0 -44px", borderRadius: "50%", background: "rgba(5,11,18,.55)", boxShadow: "inset 0 0 0 2px #fff", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          <Svg d="M8 5v14l11-7z" size={34} stroke="none" fill="#fff" />
        </button>
      )}
    </div>
  );
}

/**
 * The job opened on a computer (board Job): a window over the feed, the phone's sections in the
 * phone's order set on three columns so the job reads without scrolling: About the job and the
 * video; the key facts; what the job asks, the certificates and skills, and the closing lines.
 * The counters and Save sit in the head, X goes back to the same job, Apply for this job below.
 */
function DeskDetailsShell({
  title,
  industry,
  thumb,
  sub,
  pills,
  onBack,
  cols,
  foot,
  action,
}: {
  title: string;
  industry: string;
  thumb: ReactNode;
  sub?: ReactNode;
  pills: ReactNode;
  onBack: () => void;
  cols: [ReactNode, ReactNode, ReactNode];
  foot: ReactNode;
  action: ReactNode;
}) {
  return (
    <>
      <div aria-hidden="true" onClick={onBack} style={{ position: "absolute", inset: 0, zIndex: 7, background: "rgba(5,11,18,.6)" }} />
      <div
        role="dialog"
        aria-label={title}
        aria-modal="true"
        style={{ position: "absolute", zIndex: 7, left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: "min(1120px, calc(100% - 48px))", height: "min(810px, calc(100% - 48px))", borderRadius: 28, overflow: "hidden", background: "#F4F2EE", color: "#0D1B2A", display: "flex", flexDirection: "column", boxShadow: "0 30px 80px rgba(0,0,0,.5)" }}
      >
        <div style={{ flex: "none", minHeight: 132, boxSizing: "border-box", padding: "16px 24px", background: "#0D1B2A", color: "#fff", display: "flex", alignItems: "center", gap: 20 }}>
          <span data-gl-pic-details="" style={{ flex: "none", width: 134, height: 100, borderRadius: 14, overflow: "hidden", display: "block" }}>{thumb}</span>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".14em", color: "#E2C472" }}>{industry}</span>
            <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.15, fontWeight: 800, letterSpacing: "-.02em" }}>{title}</h1>
            {sub}
          </div>
          <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 8 }}>
            {pills}
            <button type="button" onClick={onBack} aria-label="Back to Glimt" className="gl-unset" style={{ marginLeft: 8, width: 44, height: 44, borderRadius: "50%", background: "rgba(255,255,255,.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Svg d="M6 6l12 12M18 6L6 18" size={20} stroke="#fff" width={2.4} />
            </button>
          </div>
        </div>
        <div className="gd-dlg gd-cols" style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", boxSizing: "border-box", padding: "20px 24px", display: "grid", gridTemplateColumns: "380px minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>{cols[0]}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>{cols[1]}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>{cols[2]}</div>
        </div>
        <div style={{ flex: "none", height: 72, boxSizing: "border-box", padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, boxShadow: "0 -1px 0 rgba(13,27,42,.08)", background: "rgba(244,242,238,.9)" }}>
          <span style={{ fontSize: 12, color: "#5B6B7B" }}>{foot}</span>
          {action}
        </div>
      </div>
    </>
  );
}

/** The counters and Save as pills in the head of the opened job (board Job). */
function DeskPills({ job, views, liked, likes, shares, onLike, onSave, saved, share }: { job: GlimtJob; views: number; liked: boolean; likes: number; shares: number; onLike: () => void; onSave: (el?: HTMLElement) => void; saved: boolean; share: (className: string, trigger: ReactNode) => ReactNode }) {
  return (
    <>
      <div role="img" aria-label={`${views} views`} className="gd-pill">
        <Svg d={EYE} size={20} stroke="#fff" />
        {views}
      </div>
      <button type="button" aria-label="Like" aria-pressed={liked} onClick={onLike} className={`gl-unset gd-pill ${liked ? "gl-on" : ""}`}>
        <Svg d={HEART} size={20} stroke={liked ? "#FF4D6D" : "#fff"} fill={liked ? "#FF4D6D" : "none"} />
        {likes}
      </button>
      {share(
        "gl-unset gd-pill",
        <>
          <Svg d={SHARE} size={19} stroke="#fff" />
          {shares}
        </>,
      )}
      <button type="button" aria-label={saved ? "Saved" : "Save"} aria-pressed={saved} data-gl-save="" onClick={(e) => onSave(e.currentTarget)} className="gl-unset gd-pill">
        <Svg d={BOOKMARK} size={19} stroke="#fff" fill={saved ? "#fff" : "none"} />
        {saved ? "Saved" : "Save"}
      </button>
    </>
  );
}

const CHECK = "M5 12l5 5L19 7";

/** Our own job opened on a computer: the same advert record and the same rows as the phone's Details (detailsData). */
function GlimtDeskDetails({ job, pay, check, onBack, onSave, saved, liked, likes, views, shares, onLike, share }: { job: GlimtJob; pay: GlimtPayFacts; check: string | null; onBack: () => void; onSave: (el?: HTMLElement) => void; saved: boolean; liked: boolean; likes: number; views: number; shares: number; onLike: () => void; share: (className: string, trigger: ReactNode) => ReactNode }) {
  const [play, setPlay] = useState(false);
  const advert = useGlimtAdvert(job);
  const { full, embed, rows, certificates, chips } = detailsData(job, pay, advert);
  const bullets = (items: string[]) => (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, fontSize: 14, lineHeight: 1.4 }}>
      {items.map((n) => (
        <li key={n} style={{ display: "flex", gap: 10 }}>
          <Svg d={CHECK} size={16} stroke="#8A6D1E" width={2.6} style={{ marginTop: 2 }} />
          {n}
        </li>
      ))}
    </ul>
  );
  const about =
    advert === "loading" ? (
      <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#5B6B7B" }}>
        Loading the advert
      </p>
    ) : full?.html ? (
      <section className="gd-sec">
        <h2>About the job</h2>
        <div className="am-prose gd-prose" dangerouslySetInnerHTML={{ __html: full.html }} />
        {full.htmlNo ? (
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 800 }}>{LANGUAGE_LABELS.no}</summary>
            <div lang="nb" className="am-prose gd-prose" style={{ marginTop: 10 }} dangerouslySetInnerHTML={{ __html: full.htmlNo }} />
          </details>
        ) : null}
      </section>
    ) : advert === "missing" && job.slug ? (
      <section className="gd-sec">
        <h2>About the job</h2>
        <a href={job.href} style={{ fontSize: 14, fontWeight: 700, color: "#8A6D1E" }}>
          Read the whole advert
        </a>
      </section>
    ) : null;
  const video = embed ? (
    <section className="gd-sec" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <h2 style={{ margin: "0 4px" }}>Video</h2>
      {play ? (
        <iframe title="Video of the job" src={embed.src} allow="autoplay; encrypted-media" allowFullScreen style={{ width: "100%", aspectRatio: "16 / 9", border: 0, display: "block", borderRadius: 14 }} />
      ) : (
        <button type="button" onClick={() => setPlay(true)} aria-label="Play the video of the job" className="gl-unset" style={{ position: "relative", height: 150, borderRadius: 14, overflow: "hidden", background: "#0D1B2A", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img src={job.photo} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "brightness(.55)" }} />
          <span style={{ position: "relative", width: 56, height: 56, borderRadius: "50%", background: "rgba(255,255,255,.92)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Svg d="M8 5v14l11-7z" size={24} stroke="none" fill="#0D1B2A" />
          </span>
          <span style={{ position: "absolute", left: 10, bottom: 10, height: 26, padding: "0 10px", borderRadius: 999, background: "rgba(13,27,42,.75)", color: "#fff", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center" }}>{embed.from}</span>
        </button>
      )}
      <span style={{ margin: "0 4px", fontSize: 12, lineHeight: 1.45, color: "#5B6B7B" }}>{`Plays from ${embed.from} when you press it.`}</span>
    </section>
  ) : null;
  const facts = (
    <section className="gd-sec" style={{ padding: "4px 18px" }}>
      {rows
        .filter(([, v]) => v != null && v !== "")
        .map(([k, v]) => (
          <div key={k} className="gd-row">
            <div>{k}</div>
            <div style={k === "Pay" ? { color: "#8A6D1E" } : k === "Housing" ? { color: "#1F5C3A" } : undefined}>{v}</div>
          </div>
        ))}
    </section>
  );
  const needs =
    full && (full.required.length || full.preferred.length) ? (
      <section className="gd-sec">
        <h2 style={{ marginBottom: 12 }}>What you need for this job</h2>
        {full.required.length ? bullets(full.required) : null}
        {full.preferred.length ? (
          <>
            <h3 style={{ margin: full.required.length ? "14px 0 8px" : "0 0 8px", fontSize: 12, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "#5B6B7B" }}>Helps, but not required</h3>
            {bullets(full.preferred)}
          </>
        ) : null}
      </section>
    ) : null;
  const skills = chips.length ? (
    <section className="gd-sec">
      <h2>{certificates.length ? "Certificates and skills" : "Skills"}</h2>
      <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 6 }}>
        {chips.map((c) => (
          <li key={c} style={{ padding: "5px 11px", borderRadius: 999, background: "#F4F2EE", boxShadow: "0 0 0 1px rgba(13,27,42,.1)", fontSize: 13, fontWeight: 700 }}>
            {c}
          </li>
        ))}
      </ul>
    </section>
  ) : null;
  return (
    <DeskDetailsShell
      title={job.title}
      industry={job.industry}
      thumb={<img src={job.photo} alt={job.title} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      sub={
        job.tradeNo || job.norwegianRequired ? (
          <span style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13, fontWeight: 600, color: "#C5D0DB" }}>
            {job.tradeNo ? (
              <span>
                Norwegian: <span lang="nb">{job.tradeNo}</span>
              </span>
            ) : null}
            {job.norwegianRequired ? <span style={{ height: 22, padding: "0 9px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 12, fontWeight: 800, display: "inline-flex", alignItems: "center" }}>Norwegian required</span> : null}
          </span>
        ) : null
      }
      pills={<DeskPills job={job} views={views} liked={liked} likes={likes} shares={shares} onLike={onLike} onSave={onSave} saved={saved} share={share} />}
      onBack={onBack}
      cols={[
        <>
          {about}
          {video}
          <GlimtCourse id={job.id} needed={job.norwegianRequired === true} />
        </>,
        facts,
        <>
          {needs}
          {skills}
          <p style={{ margin: "0 4px", fontSize: 12, lineHeight: 1.5, color: "#5B6B7B" }}>
            {`Open to EU and EEA citizens with a passport or national ID card. ${job.nextStep} ${job.certificate}.`}
          </p>
        </>,
      ]}
      foot={job.reference ? `Reference ${job.reference}` : null}
      action={<GlimtApply job={job} check={check} className="gl-btn gl-gold gd-apply" label="Apply for this job" />}
    />
  );
}

/** A public advert opened on a computer: the same record and rows as its phone Details, in the same window. */
function GlimtDeskPublicDetails({ job, advert, check, onBack, onSave, saved, liked, likes, views, shares, onLike, share }: { job: GlimtJob; advert: GlimtMarketAdvert | "missing" | undefined; check: string | null; onBack: () => void; onSave: (el?: HTMLElement) => void; saved: boolean; liked: boolean; likes: number; views: number; shares: number; onLike: () => void; share: (className: string, trigger: ReactNode) => ReactNode }) {
  const t = MARKET_TEXTS.en;
  const pub = job.advert!;
  const { full, closed, rows } = publicDetailsData(job, advert);
  const text =
    advert === undefined ? (
      <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#5B6B7B" }}>
        Loading the advert
      </p>
    ) : full && full.sections.length ? (
      <>
        {full.sections.map((sec) => (
          <section key={sec.title} className="gd-sec" lang={full.wordsLang}>
            <h2 lang="en">{sec.title}</h2>
            <div className="gd-prose" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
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
          </section>
        ))}
        {/* His rule, 11 December 2026: notices like this at the bottom, never at the top. */}
        {full.translated ? (
          <p style={{ margin: "0 4px", fontSize: 13, lineHeight: 1.45, color: "#5B6B7B" }}>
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
      </>
    ) : advert === "missing" ? (
      <section className="gd-sec">
        <h2>About the job</h2>
        <a href={job.href} style={{ fontSize: 14, fontWeight: 700, color: "#8A6D1E" }}>
          Read the whole advert
        </a>
      </section>
    ) : null;
  return (
    <DeskDetailsShell
      title={job.title}
      industry={job.industry}
      thumb={<Poster advert={pub} radius={14} small />}
      sub={
        <span style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13, fontWeight: 600, color: "#C5D0DB" }}>
          <span data-sign="public-advert" style={{ height: 22, padding: "0 9px", borderRadius: 999, background: "rgba(255,255,255,.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.18)", fontSize: 12, fontWeight: 700, color: "#fff", display: "inline-flex", alignItems: "center" }}>
            Public advert
          </span>
          {job.tradeNo && job.tradeNo.toLowerCase() !== pub.trade.toLowerCase() ? (
            <span>
              Norwegian: <span lang="nb">{job.tradeNo}</span>
            </span>
          ) : null}
          {job.norwegianRequired ? <span style={{ height: 22, padding: "0 9px", borderRadius: 999, background: "#E2C472", color: "#0D1B2A", fontSize: 12, fontWeight: 800, display: "inline-flex", alignItems: "center" }}>{t.norwegianRequired}</span> : null}
        </span>
      }
      pills={<DeskPills job={job} views={views} liked={liked} likes={likes} shares={shares} onLike={onLike} onSave={onSave} saved={saved} share={share} />}
      onBack={onBack}
      cols={[
        <>
          {text}
          <GlimtCourse id={job.id} needed={job.norwegianRequired === true} />
        </>,
        closed ? (
          <p role="status" style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
            {t.closed}
          </p>
        ) : (
          <section className="gd-sec" style={{ padding: "4px 18px" }}>
            {rows
              .filter(([, v]) => v != null && v !== "")
              .map(([k, v, notes]) => (
                <div key={k} className="gd-row">
                  <div>{k}</div>
                  <div>
                    {v}
                    {notes.map((n) => (
                      <span key={n} style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#5B6B7B" }}>
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
          </section>
        ),
        <>
          {full?.applyUrl ? (
            <a href={full.applyUrl} target="_blank" rel="noopener noreferrer" lang="nb" onClick={() => void marketEvent(pub.id, "check_source")} style={{ margin: "0 4px", fontSize: 14, fontWeight: 700, color: "#8A6D1E" }}>
              {t.applyDirect}
            </a>
          ) : null}
        </>,
      ]}
      foot={t.jobIdFrom(pub.id)}
      action={closed ? null : <GlimtRecommend id={pub.id} advert={advert} check={check} className="gl-unset gl-btn gl-navy gd-apply" />}
    />
  );
}
