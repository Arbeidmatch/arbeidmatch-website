import type { Metadata } from "next";

import AdvertFrame from "@/components/annonse/AdvertFrame";

export const metadata: Metadata = {
  title: { absolute: "Ny stillingsannonse | ArbeidMatch" },
  robots: { index: false, follow: false },
};

const PASS = ["title", "city", "name", "email", "phone", "utkast", "kopi", "ai", "koble"] as const;

/** The advert form of 18 December 2026 in the site's header and footer; the wizard's prefill travels into it. */
export default async function AdvertFormPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const k of PASS) {
    const v = sp[k];
    if (typeof v === "string" && v.trim()) q.set(k, v.trim().slice(0, 200));
  }
  const qs = q.toString();
  return <AdvertFrame src={`/annonse-form/index.html${qs ? `?${qs}` : ""}`} title="Ny stillingsannonse" />;
}
