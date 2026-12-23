import { describe, expect, it } from "vitest";
import { advertOpening, advertRest } from "./advert-split";
import { ownAdvertPayload, ownOpening } from "./advert-payload";
import { placePoint } from "./places";

// The shape the ATS writes (flislegger-trondheim, read 23.12.2026), shortened.
const HALF_EN =
  "<p>ArbeidMatch is hiring a tiler in Trondheim<br />We are looking for a tiler for an assignment. Needed: 1, possibly more.</p>" +
  "<h2>We offer</h2><ul><li>Permanent employment</li><li>Holiday pay 10.2 %</li></ul>" +
  "<p>You arrange travel and housing yourself.<br />We are looking for someone who</p><ul><li>has a trade certificate</li></ul>" +
  "<p>We prioritise verified references.<br />How it works</p><ol><li>You apply via the link.</li></ol>" +
  "<p>NOK 297 per hour.</p>";
const HTML = `<h2>Norsk versjon</h2><p>ArbeidMatch ansetter flislegger<br />Vi søker flislegger.</p><h2>Vi tilbyr</h2><ul><li>Fast ansettelse</li></ul><h2>English version</h2>${HALF_EN}`;

describe("advert opening and rest (ORDER 1285, DO 4)", () => {
  it("takes the heading line and the first paragraph as the opening", () => {
    expect(advertOpening(HALF_EN)).toEqual({
      heading: "ArbeidMatch is hiring a tiler in Trondheim",
      paragraph: "We are looking for a tiler for an assignment. Needed: 1, possibly more.",
    });
  });

  it("keeps everything after the first paragraph out of the opening", () => {
    const o = ownOpening({ description_html: HTML });
    const text = JSON.stringify(o);
    expect(text).not.toContain("Permanent employment");
    expect(text).not.toContain("trade certificate");
    expect(text).not.toContain("Norsk");
  });

  it("turns the ATS's trailing heading lines into headings and drops its own How it works steps", () => {
    const rest = advertRest(HALF_EN);
    expect(rest).toContain("<h3>We offer</h3>");
    expect(rest).toContain("<p>You arrange travel and housing yourself.</p><h3>We are looking for someone who</h3><ul>");
    expect(rest).not.toContain("You apply via the link");
    expect(rest).not.toContain("How it works");
    expect(rest).toContain("<p>NOK 297 per hour.</p>");
    expect(rest).not.toContain("hiring a tiler");
  });

  it("loads both languages, English first, each whole", () => {
    const p = ownAdvertPayload({ description_html: HTML, location: "Trondheim", country: "Norway" });
    expect(p.languages.map((l) => l.code)).toEqual(["en", "no"]);
    expect(p.languages[0].html.startsWith("<h2>ArbeidMatch is hiring a tiler in Trondheim</h2><p>")).toBe(true);
    expect(p.languages[1].html).toContain("Fast ansettelse");
    expect(p.map?.src).toBe("/api/job-map?lat=63.431&lon=10.395");
  });

  it("an advert without a paragraph opens with its first sentence only", () => {
    expect(advertOpening("<ul><li>One. Two.</li></ul>")?.paragraph).toBe("One.");
  });
});

describe("placePoint", () => {
  it("finds the first known town named in the place text, and nothing for an unknown one", () => {
    expect(placePoint("Oslo and the surrounding areas")?.name).toBe("Oslo");
    expect(placePoint("Fyresdal Telemark")?.name).toBe("Fyresdal");
    expect(placePoint("Strømmen")?.name).toBe("Strømmen");
    expect(placePoint("Nowhere at all")).toBeNull();
    expect(placePoint("Osloveien 4, Hamar")?.name).toBe("Hamar");
  });
});
