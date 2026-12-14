import { redirect } from "next/navigation";

/**
 * The site is not offered in Romanian (his words, 14 December 2026). The old
 * address opens the home page instead of a Romanian notice.
 */
export default function RomanianLandingPage(): never {
  redirect("/");
}
