import type { Metadata } from "next";

import { pageShellClass } from "@/components/job-ads/ui";
import { escapeHtml } from "@/lib/htmlSanitizer";
import { getSiteNumbers, text } from "@/lib/numbers";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";

// Read per request: the version in force lives in the database.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Vilkår for annonser | ArbeidMatch" },
  description: "Vilkårene for stillingsannonser på arbeidmatch.no.",
  alternates: { canonical: "/annonse/vilkar" },
  robots: { index: false, follow: false },
};

/** **bold** inside an escaped line. */
const inline = (line: string) => escapeHtml(line).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/** The approved text is short markdown: ### headings, **bold**, one clause per line. */
function render(markdown: string): string {
  return markdown
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line.startsWith("### ")
        ? `<h2 class="mt-8 mb-3 text-lg font-semibold">${inline(line.slice(4))}</h2>`
        : `<p class="mb-3 leading-relaxed">${inline(line)}</p>`,
    )
    .join("");
}

/**
 * The terms for adverts the firm accepts with the single tick when it sends an
 * advert from the advert form (jobbos.terms_versions, the version in
 * jobbos.settings.terms_approved_version: the text the owner approved on
 * 13 November 2026).
 */
export default async function AdvertTermsPage() {
  const db = getSupabaseAdminClient();
  let version: string | null = null;
  let body: string | null = null;
  if (db) {
    const js = db.schema("jobbos");
    const { data: settings } = await js.from("settings").select("terms_approved_version").limit(1).maybeSingle();
    version = (settings as { terms_approved_version?: string } | null)?.terms_approved_version ?? null;
    if (version) {
      const { data } = await js.from("terms_versions").select("text_no,placeholder").eq("version", version).maybeSingle();
      const row = data as { text_no?: string; placeholder?: boolean } | null;
      if (row?.text_no && !row.placeholder) body = row.text_no;
    }
  }
  if (body) {
    const org = text(await getSiteNumbers(), "company_org_number");
    if (org) body = body.replace("[vises fra registeret]", org);
  }
  return (
    <div className={pageShellClass}>
      <article className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="mb-6 text-3xl font-bold">Vilkår for annonser</h1>
        {body ? (
          <div dangerouslySetInnerHTML={{ __html: render(body) }} />
        ) : (
          <p>Vilkårene kan ikke vises akkurat nå. Prøv igjen om litt.</p>
        )}
      </article>
    </div>
  );
}
