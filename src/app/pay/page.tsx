import type { Metadata } from "next";

import { payFramed } from "./frame";
import { PayPage, payLang, payMetadata } from "./pay-page";

/** The pay check (ORDER 697): what a trade pays in Norway, from official sources. Owner-only until he switches it on. */
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ lang?: string | string[]; frame?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return payMetadata(payLang((await searchParams).lang));
}

export default async function Page({ searchParams }: Props) {
  const { lang, frame } = await searchParams;
  return <PayPage slug={null} lang={payLang(lang)} frame={payFramed(frame)} />;
}
