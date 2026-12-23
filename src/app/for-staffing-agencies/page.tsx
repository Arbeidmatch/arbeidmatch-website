import type { Metadata } from "next";
import StaffingAgenciesPage from "@/components/staffing-agencies/StaffingAgenciesPage";
import { nbPageMetadata } from "@/lib/nbPageMetadata";

const URL = "https://www.arbeidmatch.no/for-staffing-agencies";
const base = nbPageMetadata(
  "/for-staffing-agencies",
  "For byråer: stillingsannonser som når fagfolk fra EU/EØS | ArbeidMatch",
  "Rekrutterings- og bemanningsbyråer publiserer stillingsannonser hos ArbeidMatch og når fagfolk fra EU/EØS. Søknadene går rett til byrået. Pris per annonse etter bransje og varighet.",
);

export const metadata: Metadata = { ...base, alternates: { canonical: URL, languages: { nb: URL, "x-default": URL } } };

export default function ForStaffingAgenciesRoute() {
  return <StaffingAgenciesPage />;
}
