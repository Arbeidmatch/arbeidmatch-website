import type { Metadata } from "next";

import AdvertFrame from "@/components/annonse/AdvertFrame";

export const metadata: Metadata = {
  title: { absolute: "Mine annonser | ArbeidMatch" },
  robots: { index: false, follow: false },
};

/** The firm's panel (its adverts and bundles) in the site's header and footer. */
export default function AdvertPanelPage() {
  return <AdvertFrame src="/annonse-panel/index.html" title="Mine annonser" />;
}
