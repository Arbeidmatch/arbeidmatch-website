import AgencySourcePage, { agencySourceMetadata } from "@/components/ai-agencies/AgencySourcePage";

// ORDER 1310: the English source page an agency's AI assistant reads; built at deploy, no data at run time.
export const metadata = agencySourceMetadata("en");

export default function AiAgenciesEnPage() {
  return <AgencySourcePage lang="en" />;
}
