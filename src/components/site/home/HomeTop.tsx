"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/site/Icon";
import { SITE_PATHS } from "@/components/site/siteNav";
import { SheetFrame } from "@/components/site/sheet/SheetFrame";
import { ASSISTANTS, launchUrl, type AgencyLang, type AssistantKey } from "@/lib/ai-agencies/launch";

import { useHomeLang } from "./homeLang";

/**
 * ORDER 1310 (mockup approved 23 December 2026, docs/mockups/front-page-2026-12-23):
 * the top of the front page splits visitors at once. A company opens the request
 * sheet in one press, an agency gets its own step in the same band (its own AI
 * assistant presents ArbeidMatch, or it goes on without AI), a candidate goes
 * straight to /jobs. The NO/EN switch in the header changes this part and the
 * launch message the assistants open with.
 */

const T = {
  no: {
    h1a: "Riktig kompetanse.",
    h1b: "På rett plass.",
    lede: "Vi kobler arbeidsgivere i Skandinavia med fagfolk fra EU/EØS.",
    ebF: "For bedrifter",
    cFh: "Trenger dere fagfolk?",
    who: "Hvem er dere?",
    co: "Bedrift som trenger folk",
    ag: "Rekrutterings- eller bemanningsbyrå",
    back: "Tilbake",
    agLabel: "For rekrutterings- og bemanningsbyråer",
    agH1a: "La din egen AI",
    agH1b: "presentere ArbeidMatch",
    agLede: "La AI-en jobbe for dere, ikke omvendt. Velg en assistent og få en vurdering av hvilke tjenester som passer byrået ditt, hva de koster og når de lønner seg.",
    curious: "Jeg er nysgjerrig og vil prøve",
    free: "Gratis presentasjon · Ingen registrering hos oss · Uforpliktende",
    noAi: "Har du ingen AI-assistent?",
    dl: "Last ned en her.",
    ns: "(Ikke sponset)",
    manH: "Fortsett uten AI",
    m1: "Publiser en stillingsannonse",
    m2: "Be oss finne kandidater",
    m3: "For timebasert rekruttering avtaler vi prisen per arbeidet time med dere på forespørsel.",
    pickH: "Velg assistenten din",
    pickP: "Den åpnes i en ny fane med presentasjonen vår klar.",
    dlH: "Last ned en AI-assistent",
    dlP: "Velg en. Siden åpnes hos leverandøren.",
    opens: "åpnes i en ny fane",
    photo: "To fagfolk ved et arbeidsbord i et verksted ved fjorden",
  },
  en: {
    h1a: "The right skills.",
    h1b: "In the right place.",
    lede: "We connect employers across Scandinavia with skilled workers from the EU and EEA.",
    ebF: "For employers",
    cFh: "Do you need skilled workers?",
    who: "Who are you?",
    co: "Company looking for staff",
    ag: "Recruitment or staffing agency",
    back: "Back",
    agLabel: "For recruitment and staffing agencies",
    agH1a: "Let your AI",
    agH1b: "introduce ArbeidMatch",
    agLede: "Let AI work for you, not the other way around. Choose your assistant to explore our services, compare costs and see what makes sense for your agency.",
    curious: "I’m curious and want to try",
    free: "Free presentation · No ArbeidMatch account or commitment",
    noAi: "Don’t have an AI assistant?",
    dl: "Download one here.",
    ns: "(Not sponsored)",
    manH: "Continue without AI",
    m1: "Post a job ad",
    m2: "Ask us to find candidates",
    m3: "For hourly recruitment we agree the price per hour worked with you on request.",
    pickH: "Choose your assistant",
    pickP: "It opens in a new tab with our presentation ready.",
    dlH: "Download an AI assistant",
    dlP: "Pick one. The page opens at the provider.",
    opens: "opens in a new tab",
    photo: "Two tradespeople at a workbench in a workshop by the fjord",
  },
} as const;

/** One anonymous count per press: the assistant and the language, nothing about the visitor. */
function countClick(assistant: AssistantKey, lang: AgencyLang) {
  try {
    const body = JSON.stringify({ assistant, lang });
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/ai-click", new Blob([body], { type: "text/plain" }))) return;
    void fetch("/api/ai-click", { method: "POST", body, keepalive: true, credentials: "omit" }).catch(() => {});
  } catch {
    /* a count must never stand in the visitor's way */
  }
}

function Arrow() {
  return <Icon name="arrow" />;
}

export default function HomeTop() {
  const lang = useHomeLang();
  const t = T[lang];
  const [agency, setAgency] = useState(false);
  const [popup, setPopup] = useState<"pick" | "dl" | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const agencyRowRef = useRef<HTMLButtonElement>(null);
  const firstRender = useRef(true);
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const assistants = ASSISTANTS.filter((a) => !hidden.includes(a.key));

  // The assistants the weekly check could not open with our text stay out (ORDER 1310); asked once, when the step first opens.
  const askedHidden = useRef(false);
  useEffect(() => {
    if (!agency || askedHidden.current) return;
    askedHidden.current = true;
    fetch("/api/ai-click")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hidden?: unknown } | null) => {
        if (Array.isArray(d?.hidden)) setHidden(d.hidden.filter((x): x is string => typeof x === "string"));
      })
      .catch(() => {});
  }, [agency]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    (agency ? backRef : agencyRowRef).current?.focus({ preventScroll: true });
  }, [agency]);

  const closePopup = useCallback(() => setPopup(null), []);
  const noop = useCallback(() => {}, []);

  const photo = (
    <Image
      className="ph hm-ph"
      src="/images/home/workshop-fjord.webp"
      alt={agency ? "" : t.photo}
      width={960}
      height={960}
      sizes="(max-width: 760px) 100vw, 532px"
      // ORDER 713: the largest paint on a phone; `priority` no longer asks for it first in Next 16.
      loading="eager"
      fetchPriority="high"
    />
  );

  return (
    <section className="dark" lang={lang === "no" ? "nb" : "en"}>
      {agency ? (
        <div className="w hm-band hm-ag">
          <div>
            <p className="hm-backp">
              <button ref={backRef} type="button" className="hm-lnk" onClick={() => setAgency(false)}>
                {t.back}
              </button>
            </p>
            <p className="hm-aglabel">{t.agLabel}</p>
            <h1 className="hm-h1 hm-h1ag">
              <span className="hm-white">{t.agH1a}</span>
              <span>{t.agH1b}</span>
            </h1>
            <p className="lede hm-lede">{t.agLede}</p>
            <div className="hm-acts">
              <button type="button" className="btn gold" onClick={() => setPopup("pick")}>
                {t.curious}
              </button>
            </div>
            <p className="hm-fine">{t.free}</p>
            <div className="hm-icons">
              {assistants.map((a) => (
                <a
                  key={a.key}
                  className={`hm-ic${a.full ? " full" : ""}`}
                  href={launchUrl(a.base, lang)}
                  target="_blank"
                  rel="noopener"
                  title={a.name}
                  aria-label={`${a.name}, ${t.opens}`}
                  data-ai={a.key}
                  onClick={() => countClick(a.key, lang)}
                >
                  <img src={a.icon} alt="" width={30} height={30} />
                </a>
              ))}
            </div>
            <p className="hm-fine">
              {t.noAi}{" "}
              <button type="button" className="hm-lnk hm-gold" onClick={() => setPopup("dl")}>
                {t.dl}
              </button>{" "}
              <span className="hm-ns">{t.ns}</span>
            </p>
            <details className="hm-man">
              <summary>
                <span>{t.manH}</span>
                <Icon name="plus" />
              </summary>
              <Link className="hm-row" href={SITE_PATHS.advertForm}>
                <span>{t.m1}</span>
                <Arrow />
              </Link>
              <Link className="hm-row" href={SITE_PATHS.request}>
                <span>{t.m2}</span>
                <Arrow />
              </Link>
              <p className="hm-fine">{t.m3}</p>
            </details>
          </div>
          {photo}
        </div>
      ) : (
        <div className="w hm-band">
          <div>
            <h1 className="hm-h1">
              <span className="hm-white">{t.h1a}</span>
              <span>{t.h1b}</span>
            </h1>
            <p className="lede hm-lede">{t.lede}</p>
          </div>
          {photo}
          <div className="hm-cards">
            <article className="door hm-card">
              <span className="eb">{t.ebF}</span>
              <h2 className="h3">{t.cFh}</h2>
              <p>{t.who}</p>
              <div className="hm-pick">
                <a className="hm-row" href={SITE_PATHS.request} data-sheet="request">
                  <span>{t.co}</span>
                  <Arrow />
                </a>
                <button ref={agencyRowRef} type="button" className="hm-row" onClick={() => setAgency(true)}>
                  <span>{t.ag}</span>
                  <Arrow />
                </button>
              </div>
            </article>
            <article className="door hm-card" lang="en">
              <span className="eb">For candidates</span>
              <h2 className="h3">Looking for work in Norway?</h2>
              <p>For tradespeople from the EU and EEA. English is required, Norwegian is a plus.</p>
              <Link className="go" href={SITE_PATHS.jobs}>
                See open jobs
                <Arrow />
              </Link>
            </article>
          </div>
        </div>
      )}

      <SheetFrame open={popup === "pick"} lang={lang} title={t.pickH} sub={null} onBack={noop} onClose={closePopup}>
        <p className="hm-sheetp">{t.pickP}</p>
        <div className="hm-plist">
          {assistants.map((a) => (
            <a
              key={a.key}
              className="hm-pi"
              href={launchUrl(a.base, lang)}
              target="_blank"
              rel="noopener"
              data-ai={a.key}
              onClick={() => countClick(a.key, lang)}
            >
              <span className={`hm-tile${a.full ? " full" : ""}`}>
                <img src={a.icon} alt="" width={22} height={22} />
              </span>
              {a.name}
            </a>
          ))}
        </div>
      </SheetFrame>
      <SheetFrame open={popup === "dl"} lang={lang} title={t.dlH} sub={null} onBack={noop} onClose={closePopup}>
        <p className="hm-sheetp">{t.dlP}</p>
        <div className="hm-plist">
          {assistants.map((a) => (
            <a key={a.key} className="hm-pi" href={a.download} target="_blank" rel="noopener">
              <span className={`hm-tile${a.full ? " full" : ""}`}>
                <img src={a.icon} alt="" width={22} height={22} />
              </span>
              {a.name}
            </a>
          ))}
        </div>
      </SheetFrame>
    </section>
  );
}
