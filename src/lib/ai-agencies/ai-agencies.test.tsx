import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AgencySourcePage, { agencySourceMetadata } from "@/components/ai-agencies/AgencySourcePage";

import { derived, FACTS as F } from "./facts";
import { findOccupation, findPlace } from "@/lib/annonse/ai/form";
import { TOOL_NAMES } from "@/lib/annonse/ai/tools";

// A plain browser script, inlined into the form by scripts/build-annonse-form.mjs.
import { parseDraftBlock } from "../../../scripts/annonse-form-draft.mjs";

import { ASSISTANTS, BLOCK_LABELS, DRAFT_LINK, LAUNCH, launchUrl, MCP_URL } from "./launch";

/**
 * ORDER 1310: the checks of the frozen mockup's ai/build.mjs, kept as a test.
 * No number the fact list does not hold, no "per person / per ansatt / per
 * hode", no "sourcing", no confirmation-period days, every launch URL under
 * 2000 characters. Since 24.12.2026 the launch message gives the agency's
 * assistant exact steps to place its client order in our advert form: our MCP
 * connection first, the #utkast= link as fallback, nothing invented, no e-mails.
 */

const D = derived();

function pageText(lang: "no" | "en"): string {
  return renderToStaticMarkup(<AgencySourcePage lang={lang} />)
    .replace(/<style[\s\S]*?<\/style>/, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&apos;/g, "'");
}

const allowed = new Set<number>();
F.grid.forEach((g) => (["Basis", "Synlig", "Maks"] as const).forEach((p) => g[p].forEach((v) => allowed.add(v))));
[F.example.hypothetical, F.recruitment.min, F.recruitment.max, F.hourlyMinimum, F.example.hourly, D.difference, D.perApplication, D.perHireTwo, D.sixSingles, D.fivePlusOne, D.tenPack, D.fourSingles, D.fivePack, 2016, 2025, 2026, 25, 17, 20, 30, 14, 12, 15, 60, 90, 19, 140, 200, 4000, 9100, 1100].forEach((v) =>
  allowed.add(v),
);

const TEXTS: Array<[string, string]> = [
  ["launch-en", LAUNCH.en],
  ["launch-no", LAUNCH.no],
  ["source-no", pageText("no")],
  ["source-en", pageText("en")],
];

describe("the AI source pages and launch messages (ORDER 1310)", () => {
  for (const [label, text] of TEXTS) {
    it(`${label}: holds no number outside the fact list`, () => {
      const nums = (text.match(/\b\d[\d ]{2,}\d\b|\b\d{3,5}\b/g) || []).map((s) => Number(s.replace(/ /g, ""))).filter((v) => v >= 100 && v < 100000);
      const unknown = nums.filter((v) => !allowed.has(v) && !/^(935|667|089)$/.test(String(v)));
      expect(unknown).toEqual([]);
    });

    it(`${label}: never prices per person, per ansatt or per hode`, () => {
      const cleaned = text.replace(
        /never per person|never per person, per employee|per employee \("per ansatt"\)|per head\.|minimum volume of \d+ hours per person|\d+ hours per person|timer per person|minimum is \d+ hours per person|applies per person/gi,
        "",
      );
      expect(cleaned).not.toMatch(/per (person|ansatt|hode|head|employee)\b/i);
    });

    it(`${label}: never mentions sourcing`, () => {
      expect(text).not.toMatch(/sourcing/i);
    });

    it(`${label}: never states confirmation-period days`, () => {
      expect(text).not.toMatch(/confirmation[^.]{0,40}\b\d+\s*(days?|dager)|bekreftelses[^.]{0,40}\b\d+\s*dager/i);
    });
  }

  it("keeps every launch URL under 2000 characters", () => {
    for (const lang of ["no", "en"] as const) for (const a of ASSISTANTS) expect(launchUrl(a.base, lang).length, `${lang} ${a.name}`).toBeLessThan(2000);
  });

  it("gives exact steps to place the client order on our site, MCP first, and never asks for e-mails", () => {
    for (const lang of ["no", "en"] as const) {
      const m = LAUNCH[lang];
      expect(m, lang).toContain(MCP_URL);
      for (const tool of ["get_form_questions", "find_occupation", "find_place", "check_advert", "save_draft"]) {
        expect(m, `${lang} ${tool}`).toContain(tool);
        expect(TOOL_NAMES, tool).toContain(tool);
      }
      expect(m, lang).toContain(DRAFT_LINK);
      expect(m.indexOf(MCP_URL), lang).toBeLessThan(m.indexOf(DRAFT_LINK));
      for (const n of ["1.", "2.", "3.", "4.", "5.", "6.", "7."]) expect(m, `${lang} ${n}`).toMatch(new RegExp(`^${n.replace(".", "\\.")} `, "m"));
    }
    expect(LAUNCH.en).toMatch(/Never invent/);
    expect(LAUNCH.en).toMatch(/Do not write e-mails, letters or messages to anyone/);
    expect(LAUNCH.no).toMatch(/Aldri dikt opp/);
    expect(LAUNCH.no).toMatch(/Ikke skriv e-post, brev eller meldinger til noen/);
  });

  it("uses only block labels the advert form reads, and the form fills in from the block", () => {
    const look = {
      occupation: (q: string) => findOccupation(q)[0]?.code ?? "",
      place: (q: string) => findPlace(q).find((p) => p.place.toLowerCase() === q.toLowerCase())?.place ?? "",
    };
    const filled: Record<"no" | "en", string[]> = {
      no: ["Norge", "Tømrer", "Tømrer", "Trondheim", "Fast", "Heltid", "3", "Snarest", "250 til 270 kr per time", "Reisverk og tak", "Fagbrev", "Fast arbeid", "Engelsk", "B", "Fallsikring"],
      en: ["Norway", "Carpenter", "Tømrer", "Trondheim", "Permanent", "Full time", "3", "As soon as possible", "250 to 270 kr per hour", "Framing and roofing", "Trade certificate", "Permanent work", "English", "B", "Fall protection"],
    };
    for (const lang of ["no", "en"] as const) {
      expect(BLOCK_LABELS[lang].length, lang).toBe(filled[lang].length);
      const block = ["=== ARBEIDMATCH ===", ...BLOCK_LABELS[lang].map((l, i) => `${l}: ${filled[lang][i]}`), "=== SLUTT ==="].join("\n");
      const { answers, country } = parseDraftBlock(block, look) as unknown as { answers: Record<string, unknown>; country: string };
      expect(country, lang).toBe("no");
      expect(answers, lang).toMatchObject({ count: 3, start: "Snarest", extent: "Heltid", payKind: "Fra-til", pay1: "250", pay2: "270", per: "time", places: ["Trondheim"], industry: [look.occupation("Tømrer")] });
      expect(String(answers.tasks), lang).toBe(filled[lang][9]);
      expect(String(answers.offer), lang).toBe(filled[lang][11]);
    }
  });

  it("opens the five assistants in the owner's order, each with its own address", () => {
    expect(ASSISTANTS.map((a) => a.name)).toEqual(["ChatGPT", "Claude", "Perplexity", "Mistral Vibe", "Grok"]);
    expect(launchUrl(ASSISTANTS[0].base, "no")).toBe(`https://chatgpt.com/?q=${encodeURIComponent(LAUNCH.no)}`);
  });

  it("names no competitor or other job portal", () => {
    for (const [label, text] of TEXTS) expect(text, label).not.toMatch(/finn\.no|\bnav\b|indeed|linkedin|jobbnorge|stepstone|eures/i);
  });

  it("publishes only the founding sentence until the owner supplies the founders' text", () => {
    expect(pageText("en")).toContain("ArbeidMatch Norge AS was founded in Trondheim in 2025.");
    expect(pageText("no")).toContain("ArbeidMatch Norge AS ble stiftet i Trondheim i 2025.");
    for (const lang of ["no", "en"] as const) expect(pageText(lang)).not.toMatch(/WITHHELD|HOLDT TILBAKE|\bBoth have\b|\bBegge vet\b/);
  });

  it("links the two pages to each other: canonical and hreflang", () => {
    const no = agencySourceMetadata("no");
    const en = agencySourceMetadata("en");
    expect(no.alternates?.canonical).toBe("https://www.arbeidmatch.no/ai/agencies");
    expect(en.alternates?.canonical).toBe("https://www.arbeidmatch.no/ai/agencies/en");
    expect(no.alternates?.languages).toEqual({ nb: "https://www.arbeidmatch.no/ai/agencies", en: "https://www.arbeidmatch.no/ai/agencies/en" });
    expect(no.robots).toMatchObject({ index: true });
  });
});
