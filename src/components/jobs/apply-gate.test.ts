import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/**
 * ONE BOX, NOT TWO (REPAIR R30, 4 October 2026).
 *
 * HIS WORDS: "aici in loc de 2 casute sa fie numai una care sa le includa pe
 * amandoua". The dialog asked for the processing consent and the privacy
 * acknowledgement separately, and would not open either door until both were
 * ticked. One sentence now carries both facts.
 *
 * Read from the source: this package renders in node, with no DOM, so what can
 * be checked here is the component's text and its one piece of state. The look
 * was checked in the browser at 1440 and 390.
 */
const source = readFileSync("src/components/jobs/ApplyGateButton.tsx", "utf8");

describe("the Apply dialog's consent", () => {
  it("has exactly one tick", () => {
    // ORDER 295: the tick is the site sheet's switch now, still one of it.
    expect(source.match(/<ConsentSwitch/g)?.length).toBe(1);
    expect(source).not.toContain('type="checkbox"');
  });

  it("says both facts in the one sentence, with the notice still a link", () => {
    expect(source).toContain("I have read the");
    expect(source).toContain("and consent to ArbeidMatch processing my personal data to handle my application and find work for me.");
    expect(source).toContain('href="/privacy"');
  });

  /**
   * HIS WORDS, 8 December 2026: "tick the box to continue scoate-l ... ca se
   * misca ecranul si nu mi place sa se miste aiurea". The line that came and
   * went with the tick is gone, in both languages, and nothing in the window
   * is drawn or dropped by the tick: it only changes whether the doors answer.
   */
  it("has no line that appears or goes with the tick", () => {
    expect(source).not.toContain("Tick the box to continue.");
    expect(source).not.toContain("Kryss av i boksen");
    expect(source).not.toContain("Tick both boxes");
    // Under Close there is the 18+ line alone, the same with and without the tick.
    expect(source).toMatch(/<p>\s*<b>\{w\.adults\}<\/b>\s*<\/p>/);
  });

  /**
   * The doors open on that one tick. There is no longer a state in which a
   * person has done one half and not the other, so there is one flag.
   */
  it("opens both doors on the single tick and nothing else", () => {
    expect(source).toContain("const [accepted, setAccepted] = useState(false)");
    expect(source).not.toContain("setReadNotice");
    expect(source).not.toContain("consent && readNotice");
    expect(source.match(/aria-disabled=\{!accepted\}/g)?.length).toBe(2);
  });

  /**
   * NOTHING DOWNSTREAM LOSES A FLAG. The tick still travels as consent=1, and
   * the ATS records the processing consent, the privacy acceptance and their
   * versions from it (lib/candidate-registration-consent.ts). The second box
   * never travelled at all: it only gated this dialog.
   */
  it("still sends the consent the ATS reads", () => {
    const page = readFileSync("src/app/stilling/[slug]/page.tsx", "utf8");
    expect(page).toContain('consent: "1"');
  });
});

/**
 * THE SHORTER APPLY (ORDER 41, point 6, 5 October 2026): the advert's language
 * and the visit's random id travel to the portal, and the page stays Norwegian
 * and English only.
 */
describe("the Apply dialog carries the advert's language on", () => {
  it("adds lang and the visit id to the portal's next step and its own screen", async () => {
    const { withLanguageAndVisit } = await import("./ApplyGateButton");
    const href = "https://ats.arbeidmatch.no/candidate/login?next=%2Fcandidate%2Fapply%2Fmurer-oslo&consent=1&source=job%3Amurer-oslo";
    const out = new URL(withLanguageAndVisit(href, "ro", "visit-1"));
    expect(out.searchParams.get("lang")).toBe("ro");
    expect(out.searchParams.get("consent")).toBe("1");
    expect(out.searchParams.get("next")).toBe("/candidate/apply/murer-oslo?lang=ro&fid=visit-1");
  });

  it("leaves a link without a language as it was, apart from the visit", async () => {
    const { withLanguageAndVisit } = await import("./ApplyGateButton");
    const href = "https://ats.arbeidmatch.no/candidate/login?next=%2Fcandidate%2Fapply%2Fx";
    const out = new URL(withLanguageAndVisit(href, null, "v"));
    expect(out.searchParams.get("lang")).toBeNull();
    expect(out.searchParams.get("next")).toBe("/candidate/apply/x?fid=v");
  });

  it("speaks only Norwegian or English on the page", () => {
    expect(source).toContain('WORDS[lang === "no" ? "no" : "en"]');
    // The site's sheet keeps itself inside a phone's screen with its own scroll (ORDER 295).
    expect(source).toContain("<SheetFrame");
  });
});

/**
 * NO SECOND SIGN-IN (8 December 2026). His words: "cand este logat candidatul
 * sa nu mai fie nevoie sa se logeze din nou ca sa poata aplica". The press asks
 * whether the browser is signed in before the window opens; a yes goes to the
 * job's apply page in the portal and the window never shows.
 */
describe("Apply for somebody already signed in", () => {
  it("asks first, goes straight to the apply page on a yes, and opens the window otherwise", () => {
    const press = source.slice(source.indexOf("async function press()"), source.indexOf("const warm"));
    expect(press).toContain("await within(candidateSignedIn(), SIGNED_IN_WAIT_MS)");
    expect(press).toContain("window.location.assign(direct)");
    expect(press.indexOf("window.location.assign(direct)")).toBeLessThan(press.indexOf("setOpen(true)"));
    // The press is still counted, whichever road it takes.
    expect(press.indexOf('countStep(slug, "apply_pressed", fid)')).toBeLessThan(press.indexOf("candidateSignedIn"));
  });

  it("builds the direct road from the same link the sign-in door uses, with the language and the visit", async () => {
    const { withLanguageAndVisit } = await import("./ApplyGateButton");
    const { directApplyHref } = await import("@/lib/candidateSession");
    const login = "https://www.arbeidmatch.no/candidate-login?next=%2Fcandidate%2Fapply%2Fmurer-oslo&consent=1&source=job%3Amurer-oslo";
    expect(directApplyHref(withLanguageAndVisit(login, "no", "visit-1"))).toBe("https://ats.arbeidmatch.no/candidate/apply/murer-oslo?lang=no&fid=visit-1");
  });

  it("keeps the doors gated by the tick for everybody else", () => {
    expect(source.match(/aria-disabled=\{!accepted\}/g)?.length).toBe(2);
    expect(source.match(/tabIndex=\{accepted \? undefined : -1\}/g)?.length).toBe(2);
  });
});
