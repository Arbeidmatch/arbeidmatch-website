import type { Metadata } from "next";

import { PayPage, payLang, payMetadata } from "../pay-page";

/** /pay/<trade> (ORDER 697): the pay check with the trade already chosen, as an advert link gives it. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ trade: string }>; searchParams: Promise<{ lang?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return payMetadata(payLang((await searchParams).lang));
}

export default async function Page({ params, searchParams }: Props) {
  const [{ trade }, { lang }] = await Promise.all([params, searchParams]);
  return <PayPage slug={trade.toLowerCase()} lang={payLang(lang)} />;
}
