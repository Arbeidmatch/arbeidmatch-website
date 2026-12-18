"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

import { sitePath } from "@/components/site/siteNav";

const ContextualHelper = dynamic(() => import("@/components/ContextualHelper"), { ssr: false, loading: () => null });
const MonetizationOverlays = dynamic(() => import("@/components/monetization/MonetizationOverlays"), {
  ssr: false,
  loading: () => null,
});

/** Below-the-fold / client-only overlays - loaded without SSR (smaller initial HTML). */
export default function DeferredAppOverlays() {
  // ORDER 1134: the front page regenerated in the background is "/index" on the server (siteNav.ts sitePath).
  const pathname = sitePath(usePathname());
  if (pathname === "/" || pathname === "/no" || pathname.startsWith("/flislegger")) return null;

  return (
    <>
      <ContextualHelper />
      <MonetizationOverlays />
    </>
  );
}
