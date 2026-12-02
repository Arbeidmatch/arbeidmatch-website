import type { Metadata } from "next";

import { PayPage, payLang, payMetadata } from "./pay-page";

/** The pay check (ORDER 697): what a trade pays in Norway, from official sources. Owner-only until he switches it on. */
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return payMetadata(payLang((await searchParams).lang));
}

export default async function Page({ searchParams }: Props) {
  return <PayPage slug={null} lang={payLang((await searchParams).lang)} />;
}
