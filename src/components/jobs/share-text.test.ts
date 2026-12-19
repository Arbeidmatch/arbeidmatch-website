import { describe, expect, it } from "vitest";

import { shareTexts } from "./share-text";

describe("shareTexts", () => {
  const url = "https://www.arbeidmatch.no/stilling/plumber-bergen";

  it("writes the post, the post with the link, and the first comment", () => {
    const t = shareTexts({ title: "Plumber", place: "Bergen", pay: "320 NOK/hour", url }, "ro");
    expect(t.post).toBe("Job în Norvegia: Plumber, Bergen\n320 NOK/hour\nPentru cetățeni UE/SEE.\nCitește anunțul și aplică pe ArbeidMatch.");
    expect(t.post).not.toContain(url);
    expect(t.full).toBe(`${t.post}\n${url}`);
    expect(t.comment).toBe(`Aplică aici: ${url}`);
  });

  it("leaves out a pay line without a number and a town the title already names", () => {
    const t = shareTexts({ title: "Plumber - Bergen", place: "Bergen", pay: "Agreed at interview", url });
    expect(t.post).toBe("Job in Norway: Plumber - Bergen\nOpen to EU/EEA citizens.\nRead the advert and apply on ArbeidMatch.");
  });
});
