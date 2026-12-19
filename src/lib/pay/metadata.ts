import type { Metadata } from "next";

import { tradeBySlug, tradeSlug, type PayLang } from "./pure";
import type { PayPayload } from "./types";

/**
 * ORDER 1126: what a search engine and the tab read. The title carries no site
 * suffix: the root layout's template adds " | ArbeidMatch" once. The page is
 * indexed only while the visitors' read of the pay check answers (the switch is
 * on and the payload is not a private test); otherwise it stays noindex.
 */
export function payMetadataFor(lang: PayLang, slug: string | null, payload: PayPayload | null): Metadata {
  const isPublic = payload !== null && payload.privateTest === false && payload.trades.length > 0;
  const trade = isPublic && slug !== null ? tradeBySlug(payload, slug) : null;
  const no = lang === "no";
  const title = trade
    ? no
      ? `Hva tjener en ${trade.labelNo.toLowerCase()} i Norge?`
      : `What does ${/^[aeiou]/i.test(trade.labelEn) ? "an" : "a"} ${trade.labelEn.toLowerCase()} earn in Norway?`
    : no
      ? "Hva blir lønnen din i Norge?"
      : "What is your salary in Norway?";
  const description = no
    ? "Se hva lønnen din blir i Norge etter skatt, regnet fra offisielle kilder, og sammenlign den med lønnen du har hjemme."
    : "See what your pay would be in Norway after tax, worked out from official sources, and compare it with what you earn at home.";
  const path = trade ? `/info-salary/${tradeSlug(trade.key)}` : "/info-salary";
  return {
    title,
    description,
    alternates: isPublic ? { canonical: path } : undefined,
    robots: isPublic ? { index: true, follow: true } : { index: false, follow: false },
  };
}
