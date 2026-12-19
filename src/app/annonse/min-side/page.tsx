import type { Metadata } from "next";

import AdvertFrame from "@/components/annonse/AdvertFrame";

export const metadata: Metadata = {
  title: { absolute: "Mine annonser | ArbeidMatch" },
  robots: { index: false, follow: false },
};

const REQUEST = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The firm's panel (its adverts, bundles and assistants) in the site's header and footer. */
export default async function AdvertPanelPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const koble = typeof sp.koble === "string" && REQUEST.test(sp.koble) ? sp.koble : "";
  return <AdvertFrame src={`/annonse-panel/index.html${koble ? `?koble=${koble}` : ""}`} title="Mine annonser" />;
}
