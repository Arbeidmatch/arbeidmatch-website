import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GlimtFeed, SavedNote, VisitSaveWindow } from "@/components/glimt/GlimtFeed";
import { glimtPublicOf } from "./public-advert";
import type { GlimtJob } from "./feed";
import { GLIMT_CARD_DEFAULTS } from "./rules";
import { VISIT_SAVES_KEY } from "./visit-saves";

/**
 * ORDER 959: the window of a visitor's first save and the saved state, as the approved board draws them
 * (docs/mockups/glimt-tap-hint-2026-12-10, Phone-first-save-window and Phone-saved-message).
 */
function own(id: string): GlimtJob {
  return {
    ...glimtPublicOf(
      {
        id,
        kind: "market",
        state: "open",
        privateTest: false,
        trade: { key: "bricklayer", en: "bricklayer", no: "murer" },
        title: "Bricklayer",
        place: "Trondheim",
        zone: null,
        employer: "ArbeidMatch",
        pay: null,
        perks: [],
        englishWorks: true,
        experienceInsteadOfCertificate: false,
        newToday: false,
        positions: 1,
        applyBy: null,
        postedAt: "2026-12-07T08:00:00Z",
        recruitmentOnly: false,
        views: 1,
        hearts: 0,
        shares: 0,
      },
      [],
    ),
    id,
    slug: `own-${id}`,
    href: `/stilling/own-${id}`,
    title: "Bricklayer",
    photo: "/x.jpg",
    engagement: "staffing",
    advert: undefined,
  };
}

const PAY = { trades: {}, tax: null, eurNok: null, monthHours: null, live: false };

describe("the first-save window (ORDER 959)", () => {
  const html = renderToStaticMarkup(<VisitSaveWindow wide={false} regHref="https://www.arbeidmatch.no/candidate-register?source=glimt" signInHref="/candidate-login" onClose={() => undefined} />);

  it("says exactly the approved words, in the approved order", () => {
    const text = html.replace(/<[^>]+>/g, "|").split("|").map((t) => t.trim()).filter(Boolean);
    expect(text).toEqual(["Saved for this visit", "Your saved jobs wait under Save until you close the page. Create a free profile and they move into it.", "Create profile", "Sign in", "Not now"]);
    expect(html).not.toContain("Sign in to save");
  });

  it("Create profile is the registration from Glimt, Sign in the feed's own sign-in", () => {
    expect(html).toContain('href="https://www.arbeidmatch.no/candidate-register?source=glimt"');
    expect(html).toContain('href="/candidate-login"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-labelledby="gl-visit-save"');
  });

  it("never tells the visitor anything is deleted or lost", () => {
    expect(html.toLowerCase()).not.toMatch(/delet|lost|gone|removed/);
  });
});

describe("the saved message", () => {
  it("is a status message with the visit's words", () => {
    const html = renderToStaticMarkup(<SavedNote text="Saved for this visit" find={() => null} onDone={() => undefined} />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Saved for this visit");
  });
});

describe("Save shows saved for a job saved in this visit", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("our own job saved for the visit shows the filled bookmark and Saved on the rail", () => {
    const store = new Map([[VISIT_SAVES_KEY, JSON.stringify({ own: ["a"], adverts: [], told: true, tries: 0 })]]);
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    const html = renderToStaticMarkup(<GlimtFeed jobs={[own("a"), own("b")]} cards={GLIMT_CARD_DEFAULTS} trades={[]} pay={PAY} signInHref="/candidate-login" onClose={() => undefined} />);
    expect(html).toContain('aria-label="Saved" aria-pressed="true"');
    expect(html).toMatch(/aria-label="Saved" aria-pressed="true"[^>]*data-gl-save=""><span[^>]*><svg[^>]*fill:#fff/);
    expect(html).not.toContain("Sign in to save");
  });
});
