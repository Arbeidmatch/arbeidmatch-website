import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script, inlined into the form by scripts/build-annonse-form.mjs
import { decodeDraftHash, parseDraftBlock } from "../../../../scripts/annonse-form-draft.mjs";

import { findOccupation, findPlace } from "./form";

/** The form's own lists, as the page looks them up. */
const look = {
  occupation: (q: string) => findOccupation(q)[0]?.code ?? "",
  place: (q: string) => findPlace(q).find((p) => p.place.toLowerCase() === q.toLowerCase())?.place ?? "",
};

// The block the owner's Claude wrote on 22.12.2026 (his screenshot, ORDER 1275), with a test firm.
const EXAMPLE = `=== ARBEIDMATCH ===
Stillingstittel: Tømrer
Yrke: Tømrer
Land: Norge
Arbeidssted: Trondheim area
Ansettelse: Permanent, employed by Example Bygg AS
Omfang: Full time, 37.5 hours per week
Antall stillinger: 3 to 5
Oppstart: As soon as possible
Lønn: 250 to 270 kr per hour, gross
Overskrift: Tømrer i Trondheim - faste prosjekter
Arbeidsoppgaver: Framing, roofing and interior work
on new houses.
Hvem vi ser etter: A carpenter with a trade certificate.
Vi tilbyr: Permanent work and paid overtime.
Språk: Norwegian or English
Krav: Fagbrev som tømrer, right to work in Norway
Førerkort: B
Sertifikater: Fall protection, scaffold
Om bedriften: Example Bygg AS builds houses around Trondheim.
Søknad: jobb@example.invalid
Søknadsfrist: 4 weeks
Spørsmål:
1. Har du fagbrev som tømrer? (må)
2. Har du førerkort klasse B?
=== SLUTT ===`;

describe("the assistant's draft block, read in the browser (ORDER 1275)", () => {
  it("fills the form from the 22.12.2026 example", () => {
    const { country, answers: a } = parseDraftBlock(EXAMPLE, look);
    expect(country).toBe("no");
    expect(a).toMatchObject({
      title: "Tømrer",
      industry: ["7115"],
      places: ["Trondheim"],
      type: "Fast stilling",
      extent: "Heltid",
      count: 3,
      start: "Snarest",
      payKind: "Fra-til",
      pay1: "250",
      pay2: "270",
      per: "time",
      who: "A carpenter with a trade certificate.",
      offer: "Permanent work and paid overtime.",
      about: "Example Bygg AS builds houses around Trondheim.",
      wlang: ["Norsk", "Engelsk"],
      req: ["Rett til å jobbe i Norge", "Fagbrev"],
      lic: ["B"],
      certs: ["Fallsikring", "Stillas"],
      apply: ["E-post"],
      applyMail: "jobb@example.invalid",
      deadline: "4 uker",
      pre: "Ja",
    });
    expect(a.tasks).toBe("Framing, roofing and interior work\non new houses.");
    expect(a.qs).toEqual([
      { k: "own:Har du fagbrev som tømrer?", must: true },
      { k: "own:Har du førerkort klasse B?", must: false },
    ]);
  });

  it("leaves a value empty when its meaning is not clear", () => {
    const { country, answers: a } = parseDraftBlock(
      "=== ARBEIDMATCH ===\nLand: Europe\nAnsettelse: depends on the project size\nOmfang: as needed\nLønn: competitive\nAntall stillinger: several\nArbeidssted: Atlantis\n=== SLUTT ===",
      look,
    );
    expect(country).toBe("");
    for (const k of ["type", "extent", "payKind", "per", "count", "places"]) expect(a).not.toHaveProperty(k);
  });

  it("reads a link to the form, and a damaged link still fills what it can", () => {
    const hash = `#utkast=${encodeURIComponent(EXAMPLE)}`;
    expect(parseDraftBlock(decodeDraftHash(hash), look).answers.title).toBe("Tømrer");
    // Cut in the middle of a character and with a broken escape: the first fields still come through.
    const broken = hash.slice(0, hash.indexOf(encodeURIComponent("Lønn")) + 4).replace("Stillingstittel", "Stillingstittel%E");
    const a = parseDraftBlock(decodeDraftHash(broken), look).answers;
    expect(a).toMatchObject({ type: "Fast stilling", extent: "Heltid", count: 3 });
    expect(a).not.toHaveProperty("payKind");
  });

  it("takes a fixed monthly pay and a part-time share", () => {
    const { answers: a } = parseDraftBlock("Lønn: 45 000 kr per month\nOmfang: Deltid 60 %", look);
    expect(a).toMatchObject({ payKind: "Fast lønn", pay0: "45000", per: "måned", extent: "Deltid", pct: "60" });
  });
});
