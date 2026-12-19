import type { Metadata } from "next";
import { payFontClass } from "@/app/fonts/pay-fonts";
import { notFound, redirect } from "next/navigation";

import PayCheck from "@/components/pay/PayCheck";
import { candidateRegisterHref } from "@/lib/candidateGate";
import { fetchMarketJobs, previewTokenFromCookies } from "@/lib/market-jobs/fetch";
import { parseMarketLang } from "@/lib/market-jobs/i18n";
import { fetchPayCheck } from "@/lib/pay/fetch";
import { payJobsFrom } from "@/lib/pay/jobs";
import { payMetadataFor } from "@/lib/pay/metadata";
import { tradeBySlug, tradeSlug, type PayLang } from "@/lib/pay/pure";

import { PAY_FRAME_CSS } from "./frame";

/** The pay check speaks English and Norwegian (rule: candidates read EN and NO); any other choice reads English. */
export function payLang(raw: string | string[] | undefined): PayLang {
  return parseMarketLang(raw) === "no" ? "no" : "en";
}

function withLang(path: string, lang: PayLang, frame = false): string {
  const q = [lang === "no" ? "lang=no" : null, frame ? "frame=1" : null].filter(Boolean).join("&");
  return q ? `${path}?${q}` : path;
}

/** Seconds the visitors' copy of the public read is kept (ORDER 1067 pattern); a preview token never uses it. */
const PAY_META_KEEP_SECONDS = 300;

export async function payMetadata(lang: PayLang, slug: string | null = null): Promise<Metadata> {
  return payMetadataFor(lang, slug, await fetchPayCheck(null, PAY_META_KEEP_SECONDS));
}

/**
 * /info-salary and /info-salary/<trade> (ORDER 697, moved from /pay by ORDER 1126). Per request, never cached: while the
 * owner's switch is off RecOS answers only a signed-in staff member's preview,
 * so an anonymous visitor gets this site's 404. A trade the payload does not
 * offer (unknown, or without a live figure) falls back to /info-salary.
 */
export async function PayPage({ slug, lang, frame = false }: { slug: string | null; lang: PayLang; frame?: boolean }) {
  const token = await previewTokenFromCookies();
  const payload = await fetchPayCheck(token);
  // No public answer, no figures, or no trade with a live figure: there is no page, never an empty slip.
  if (!payload || payload.trades.length === 0) notFound();
  let given: string | null = null;
  if (slug !== null) {
    const t = tradeBySlug(payload, slug);
    if (!t) redirect(withLang("/info-salary", lang, frame));
    given = t.key;
  }
  const market = await fetchMarketJobs(token);
  const jobs = payJobsFrom(market.jobs, payload.trades.map((t) => t.jobTradeKey));
  const here = slug === null ? "/info-salary" : `/info-salary/${tradeSlug(given as string)}`;
  const register = candidateRegisterHref("site");
  return (
    // data-pay-check: Glimt's window reads it to know the frame holds the pay check (ORDER 950).
    <div className={payFontClass} style={{ width: "100%" }} data-pay-check="">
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
