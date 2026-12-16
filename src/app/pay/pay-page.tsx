import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { notFound, redirect } from "next/navigation";

import PayCheck from "@/components/pay/PayCheck";
import { candidateRegisterHref } from "@/lib/candidateGate";
import { fetchMarketJobs, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { parseMarketLang } from "@/lib/market-jobs/i18n";
import { fetchPayCheck } from "@/lib/pay/fetch";
import { payJobsFrom } from "@/lib/pay/jobs";
import { tradeBySlug, tradeSlug, type PayLang } from "@/lib/pay/pure";

import { PAY_FRAME_CSS } from "./frame";

const sans = Inter({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--font-pay-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin", "latin-ext"], weight: ["500", "700"], variable: "--font-pay-mono", display: "swap" });

/** The pay check speaks English and Norwegian (rule: candidates read EN and NO); any other choice reads English. */
export function payLang(raw: string | string[] | undefined): PayLang {
  return parseMarketLang(raw) === "no" ? "no" : "en";
}

function withLang(path: string, lang: PayLang, frame = false): string {
  const q = [lang === "no" ? "lang=no" : null, frame ? "frame=1" : null].filter(Boolean).join("&");
  return q ? `${path}?${q}` : path;
}

export function payMetadata(lang: PayLang): Metadata {
  return {
    title: lang === "no" ? "Hva blir lønnen din i Norge? | ArbeidMatch" : "What is your salary in Norway? | ArbeidMatch",
    // Owner-only first (step 14): nothing about the page is indexed until he switches it on.
    robots: { index: false, follow: false },
  };
}

/**
 * /pay and /pay/<trade> (ORDER 697). Per request, never cached: while the
 * owner's switch is off RecOS answers only a signed-in staff member's preview,
 * so an anonymous visitor gets this site's 404. A trade the payload does not
 * offer (unknown, or without a live figure) falls back to /pay.
 */
export async function PayPage({ slug, lang, frame = false }: { slug: string | null; lang: PayLang; frame?: boolean }) {
  const token = await previewTokenFromCookies();
  const payload = await fetchPayCheck(token);
  // No public answer, no figures, or no trade with a live figure: there is no page, never an empty slip.
  if (!payload || payload.trades.length === 0) notFound();
  let given: string | null = null;
  if (slug !== null) {
    const t = tradeBySlug(payload, slug);
    if (!t) redirect(withLang("/pay", lang, frame));
    given = t.key;
  }
  const market = await fetchMarketJobs(token);
  const jobs = payJobsFrom(market.jobs, payload.trades.map((t) => t.jobTradeKey));
  const here = slug === null ? "/pay" : `/pay/${tradeSlug(given as string)}`;
  const register = candidateRegisterHref("site");
  return (
    // data-pay-check: Glimt's window reads it to know the frame holds the pay check (ORDER 950).
    <div className={`${sans.variable} ${mono.variable}`} style={{ width: "100%" }} data-pay-check="">
      {frame ? <style>{PAY_FRAME_CSS}</style> : null}
      <PayCheck
        payload={payload}
        given={given}
        lang={lang}
        jobs={jobs}
        registerHref={lang === "no" ? `${register}${register.includes("?") ? "&" : "?"}lang=no` : register}
        employersHref="/for-employers"
        newsletterHref="/newsletter"
        langHref={{ en: withLang(here, "en", frame), no: withLang(here, "no", frame) }}
      />
    </div>
  );
}
