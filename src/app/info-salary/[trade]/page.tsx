import type { Metadata } from "next";

import { payFramed } from "../frame";
import { PayPage, payLang, payMetadata } from "../pay-page";

/** /info-salary/<trade> (ORDER 697): the pay check with the trade already chosen, as an advert link gives it. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ trade: string }>; searchParams: Promise<{ lang?: string | string[]; frame?: string | string[] }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ trade }, { lang }] = await Promise.all([params, searchParams]);
  return payMetadata(payLang(lang), trade.toLowerCase());
}

export default async function Page({ params, searchParams }: Props) {
  const [{ trade }, { lang, frame }] = await Promise.all([params, searchParams]);
  return <PayPage slug={trade.toLowerCase()} lang={payLang(lang)} frame={payFramed(frame)} />;
}
