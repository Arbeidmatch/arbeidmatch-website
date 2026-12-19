import { NextRequest } from "next/server";

import { addressLine, jobbos } from "@/lib/annonse/firmAccount";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { normalizeOrgNumber } from "@/lib/orgNumber";

export const dynamic = "force-dynamic";

type Unit = {
  navn?: string;
  organisasjonsnummer?: string;
  forretningsadresse?: { adresse?: string[]; postnummer?: string; poststed?: string; landkode?: string };
  slettedato?: string;
  konkurs?: boolean;
  underAvvikling?: boolean;
  underTvangsavviklingEllerTvangsopplosning?: boolean;
};

const open = (u: Unit) =>
  !u.slettedato && !u.konkurs && !u.underAvvikling && !u.underTvangsavviklingEllerTvangsopplosning;

const hit = (u: Unit): [string, string, string] => {
  const a = u.forretningsadresse ?? {};
  return [
    u.navn ?? "",
    u.organisasjonsnummer ?? "",
    addressLine({ street: (a.adresse ?? []).filter(Boolean).join(", "), postcode: a.postnummer, city: a.poststed }),
  ];
};

/**
 * The register search of "Firmaet deres": by name, or by number from three
 * digits, in the Norwegian register (data.brreg.no). Answers at most five
 * [name, org number, address] rows of units that are not closed. An org
 * number on the owner's test list is answered as its test firm.
 */
export async function GET(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-firma-sok", 90, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ ok: false, hits: [] }, { status: 429 });
  const q = String(request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return noStoreJson({ ok: true, hits: [] });

  const digits = q.replace(/\D/g, "");
  const byNumber = /^[\d\s-]+$/.test(q);
  if (byNumber && digits.length < 3) return noStoreJson({ ok: true, hits: [] });

  const org = normalizeOrgNumber(q);
  if (org) {
    const db = jobbos();
    if (db) {
      const { data } = await db.from("test_org_numbers").select("org_number,name").eq("org_number", org).maybeSingle();
      if (data) {
        const row = data as { org_number: string; name: string };
        return noStoreJson({ ok: true, hits: [[row.name, row.org_number, ""]] });
      }
    }
  }

  try {
    let units: Unit[] = [];
    if (org) {
      const r = await fetch(`https://data.brreg.no/enhetsregisteret/api/enheter/${org}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) units = [(await r.json()) as Unit];
      else if (r.status !== 404 && r.status !== 410) return noStoreJson({ ok: false, hits: [] }, { status: 502 });
    } else if (!byNumber) {
      const r = await fetch(`https://data.brreg.no/enhetsregisteret/api/enheter?navn=${encodeURIComponent(q)}&size=10`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) return noStoreJson({ ok: false, hits: [] }, { status: 502 });
      units = ((await r.json()) as { _embedded?: { enheter?: Unit[] } })._embedded?.enheter ?? [];
    }
    const hits = units.filter((u) => u.organisasjonsnummer && open(u) && (u.forretningsadresse?.landkode ?? "NO") === "NO").slice(0, 5).map(hit);
    return noStoreJson({ ok: true, hits });
  } catch {
    return noStoreJson({ ok: false, hits: [] }, { status: 502 });
  }
}
