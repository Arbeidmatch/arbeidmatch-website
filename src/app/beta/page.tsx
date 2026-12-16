import type { Metadata } from "next";
import { getBoard } from "@/lib/jobs-facets";
import { BetaForside } from "./BetaForside";

/**
 * The new front page, on a hidden route while it is judged.
 *
 * HIS YES, 29 October 2026, after three mock-ups: the brand first, a single
 * photograph, thin serif headlines, lists instead of cards, the open jobs
 * behind one link, by his word of the same day ("jiburile sa nu fie pe prima
 * pagina ci sa fie trimitere catre ele"). Built here so he can see it live, on a computer and on a
 * phone, before it replaces "/". Not indexed, not linked from anywhere.
 */

export const metadata: Metadata = {
  title: { absolute: "Bemanning og rekruttering i Norge | ArbeidMatch (beta)" },
  description: "Fagfolk som møter opp. Bemanning og rekruttering til bygg, industri, elektro og logistikk.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function BetaForsidePage() {
  const board = await getBoard();
  return (
    <div lang="nb">
      <BetaForside totalOpen={board.ok ? board.totalOpen : 0} />
    </div>
  );
}
