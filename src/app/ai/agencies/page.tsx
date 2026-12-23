import AgencySourcePage, { agencySourceMetadata } from "@/components/ai-agencies/AgencySourcePage";

// ORDER 1310: the Norwegian source page an agency's AI assistant reads; built at deploy, no data at run time.
export const metadata = agencySourceMetadata("no");

export default function AiAgenciesPage() {
  return <AgencySourcePage lang="no" />;
}
