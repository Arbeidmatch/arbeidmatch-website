import { describe, expect, it } from "vitest";

import { fromContent, toContent } from "../../../../scripts/annonse-form-v4-map.mjs";

import { cleanAnswers } from "./form";

/** The new page's state as the approved mockup of 22.12.2026 keeps it, filled in. */
const S = {
  lang: "NO",
  cty: "Norge",
  title: "Tømrer",
  occ: "Tømrer",
  occCode: "7115",
  dept: "Bygg og anlegg",
  type: "Fast stilling",
  ext: "Heltid",
  n: 3,
  days: ["Ukedager"],
  tod: ["Dagtid"],
  shift: "Rotasjon 14/14",
  start: "Velg dato",
  startDate: "2027-01-11",
  place: "Trondheim",
  places: ["Trondheim", "Stjørdal"],
  postcode: "7010",
  street: "Kongens gate 1",
  pay: "Lønnsspenn",
  p0: "250",
  p1: "270",
  per: "Time",
  tasks: "Forskaling",
  who: "Fagbrev",
  offer: "Faste oppdrag",
  perks: ["Bolig", "Reise betalt"],
  slang: ["Norsk", "Engelsk"],
  req: ["Fagbrev"],
  lic: ["B"],
  cert: ["Fallsikring"],
  head: "Tømrer i Trondheim, bolig ordnet",
  about: "Byggefirma.",
  web: "firma.no",
  sector: "Privat",
  apply: ["E-post", "Ekstern lenke"],
  mail: "jobb@firma.no",
  link: "https://firma.no/jobb",
  due: "4 uker",
  pre: "Ja",
  qs: [{ k: "req:Fagbrev", must: true }, { k: "own:Har du bil?", must: false }],
  cmail: "Post@Firma.no",
  cname: "Kontakt",
  cphone: "12345678",
  inv: "EHF",
  pk: "synlig",
  ddays: 30,
  from: "Fra en dato",
  fromDate: "2027-01-04",
  ok: 1,
};

describe("the new form's state and the live form's content", () => {
  it("maps every answer to the live keys", () => {
    const { country, content } = toContent(S);
    expect(country).toBe("no");
    expect(content).toMatchObject({
      title: "Tømrer",
      industry: ["7115"],
      type: "Fast stilling",
      extent: "Heltid",
      count: 3,
      arr: ["Rotasjon 14/14"],
      start: "Dato",
      startDate: "2027-01-11",
      places: ["Trondheim", "Stjørdal"],
      city: "Trondheim",
      payKind: "Fra-til",
      pay0: "",
      pay1: "250",
      pay2: "270",
      per: "time",
      ben: ["Bolig", "Reise betalt"],
      wlang: ["Norsk", "Engelsk"],
      certs: ["Fallsikring"],
      headline: "Tømrer i Trondheim, bolig ordnet",
      applyMail: "jobb@firma.no",
      applyLink: "https://firma.no/jobb",
      deadline: "4 uker",
      qs: [{ k: "req:Fagbrev", must: true }, { k: "own:Har du bil?", must: false }],
      email: "post@firma.no",
      invWay: "EHF",
      pk: "synlig",
      days: 30,
      visible: "Dato",
      visDate: "2027-01-04",
      terms: true,
      privacy: true,
      lawful: true,
    });
  });

  it("keeps what the assistant's tools accept", () => {
    const { content } = toContent(S);
    const clean = cleanAnswers(content);
    for (const k of ["title", "industry", "type", "extent", "count", "places", "payKind", "pay1", "pay2", "per", "wlang", "headline", "apply", "deadline"]) {
      expect(clean[k]).toEqual(content[k as keyof typeof content]);
    }
  });

  it("comes back to the same state", () => {
    const { country, content } = toContent(S);
    const back: Record<string, unknown> = fromContent(content, country);
    for (const k of ["cty", "title", "occ", "occCode", "type", "ext", "n", "days", "tod", "shift", "start", "startDate", "place", "places", "postcode", "street", "pay", "p0", "p1", "per", "tasks", "who", "offer", "perks", "slang", "req", "lic", "cert", "head", "about", "web", "sector", "apply", "mail", "link", "due", "pre", "qs", "cname", "cphone", "inv", "pk", "ddays", "from", "fromDate"]) {
      expect(back[k], k).toEqual(S[k as keyof typeof S]);
    }
    expect(back.cmail).toBe("post@firma.no");
  });

  it("a fixed pay goes to pay0, and no questions without Ja", () => {
    const { content } = toContent({ ...S, pay: "Fast lønn", p0: "300", p1: "", pre: "Nei" });
    expect(content).toMatchObject({ payKind: "Fast lønn", pay0: "300", pay1: "", pay2: "", qs: [] });
  });

  it("an empty page gives empty content, and junk gives nothing", () => {
    const { country, content } = toContent({});
    expect(country).toBe("");
    expect(content).toMatchObject({ title: "", industry: [], count: 1, places: [], visible: "", terms: false });
    expect(fromContent(null, "no")).toEqual({});
    expect(fromContent({ count: "x", industry: [1], places: "Oslo" }, "zz")).toEqual({});
  });

  it("an older draft with only a city fills the place", () => {
    expect(fromContent({ city: "Bergen", visible: "Etter godkjenning" }, "no")).toEqual({ cty: "Norge", places: ["Bergen"], place: "Bergen", from: "Så snart den er godkjent" });
  });
});
