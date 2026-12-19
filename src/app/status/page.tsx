import type { Metadata } from "next";
import { PlatformStatus } from "./platform-status";
export const metadata: Metadata = {
  title: "ArbeidMatch platform status",
  description: "Current service updates and incidents for ArbeidMatch.",
  robots: { index: false, follow: false },
};
export default function StatusPage() {
  return <PlatformStatus />;
}
