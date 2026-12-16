/**
 * THE PICTURE A SHARED LINK OF A MARKET JOB SHOWS (ORDER 954).
 *
 * His words, 10 December 2026: "si vreau sa revizionam ce poze apar in
 * distribuire la linkurile sitului", then "aprob glimt dar websitul nu". Board 2
 * of the frozen mockup (ATS branch mockups/share-pictures-jobs-2026-12-10,
 * commit f001853ce): 1200 x 630, on the left the 502 x 502 grey tile Glimt draws
 * for a public advert ("Public advert", the role, the place), on the right the
 * category, title, pay, place and employer as Glimt words them, then the pill.
 *
 * His rule of 2 December 2026: a picture of a job that is not ours carries no
 * ArbeidMatch logo, name or watermark. Every word comes from Glimt's own item
 * for the advert (glimtPublicOf, built on marketCardView), in English; a value
 * the advert does not state leaves its line out. A closed job and a job not
 * found draw the plain tile with the page's own wording and nothing of the advert.
 */

import { createHash } from "node:crypto";
import type { ReactNode } from "react";
import { placeOf } from "@/lib/glimt/feed";
import { glimtPublicOf } from "@/lib/glimt/public-advert";
import { marketCardView } from "@/lib/market-jobs/pure";
import type { MarketSiteCard } from "@/lib/market-jobs/types";
import { BUILDING, GOLD, GlimtPill, Icon, PAD, PHOTO, PIN, SHARE_HEIGHT, SHARE_WIDTH, paySize, titleSize } from "./glimt-share";

export type MarketShareInputs = {
  category: string;
  title: string;
  /** The advert's own pay, or null when it states none: then the line is left out. */
  pay: string | null;
  place: string;
  employer: string;
  /** The role in large letters on the tile. */
  tileRole: string;
  /** The place under it, as the advert names it; empty when it names none. */
  tilePlace: string;
};

/** What the picture says about an open market job: Glimt's item for it, in English (DO 4, DO 5). */
export function marketShareInputs(card: MarketSiteCard): MarketShareInputs {
  const g = glimtPublicOf(card, []);
  const view = marketCardView(card, false, "en");
  return {
    category: g.industry.trim(),
    title: g.title,
    pay: view.payStated && view.pay ? view.pay : null,
    place: placeOf(g),
    employer: g.employer,
    tileRole: g.advert?.trade ?? view.title,
    tilePlace: g.advert?.place ?? "",
  };
}

/** A short value that changes whenever anything drawn changes, for the picture's address. */
export function marketShareVersion(inputs: MarketShareInputs): string {
  return createHash("sha1").update(JSON.stringify(inputs)).digest("hex").slice(0, 12);
}

/** The tile's inner width: 502 less its 40 px padding on each side. */
const TILE_TEXT = PHOTO - 80;

const TILE_BACKGROUND =
  "repeating-linear-gradient(135deg, rgba(255,255,255,.035) 0px, rgba(255,255,255,.035) 2px, rgba(255,255,255,0) 2px, rgba(255,255,255,0) 26px), radial-gradient(ellipse 80% 70% at 75% 15%, rgba(150,162,178,.55), rgba(60,70,84,.55) 55%, rgba(30,38,50,.9))";

const BOARD_BACKGROUND = "radial-gradient(ellipse 70% 80% at 60% 10%, rgba(120,134,152,.40), rgba(120,134,152,0) 60%), linear-gradient(180deg, #131C28, #050B12)";

function Board({ children, centred }: { children: ReactNode; centred?: boolean }) {
  return (
    <div
      style={{
        width: SHARE_WIDTH,
        height: SHARE_HEIGHT,
        display: "flex",
        justifyContent: centred ? "center" : "flex-start",
        gap: PAD,
        padding: PAD,
        fontFamily: "Plus Jakarta Sans",
        color: "#fff",
        backgroundColor: "#0B131D",
        backgroundImage: BOARD_BACKGROUND,
      }}
    >
      {children}
    </div>
  );
}

/** The grey tile: an optional "Public advert" sign, the words in large letters and the place under them. */
function Tile({ words, place, sign }: { words: string; place: string; sign: boolean }) {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        gap: 14,
        width: PHOTO,
        height: PHOTO,
        flex: "none",
        padding: 40,
        borderRadius: 30,
        overflow: "hidden",
        backgroundColor: "#2A333F",
        backgroundImage: TILE_BACKGROUND,
        border: "1px solid rgba(255,255,255,.18)",
      }}
    >
      {sign ? (
        <div style={{ position: "absolute", left: 18, top: 18, display: "flex", alignItems: "center", height: 40, padding: "0 18px", borderRadius: 999, fontSize: 18, fontWeight: 700, background: "#0D1B2A", border: "1px solid rgba(255,255,255,.2)" }}>
          Public advert
        </div>
      ) : null}
      <div style={{ display: "flex", fontSize: titleSize(words, 64, TILE_TEXT), fontWeight: 800, lineHeight: 1.02, wordBreak: "break-word" }}>{words}</div>
      {place ? <div style={{ display: "flex", fontSize: 28, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "#B9C6D3" }}>{place}</div> : null}
    </div>
  );
}

/** Board 2 of the frozen mockup, for an open market job. */
export function MarketShareCard({ inputs }: { inputs: MarketShareInputs }) {
  return (
    <Board>
      <Tile words={inputs.tileRole} place={inputs.tilePlace} sign />
      <div style={{ display: "flex", flex: 1, minWidth: 0, flexDirection: "column", justifyContent: "center", gap: 18 }}>
        {inputs.category ? (
          <div style={{ display: "flex", fontSize: 20, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD }}>{inputs.category}</div>
        ) : null}
        <div style={{ display: "flex", fontSize: titleSize(inputs.title, 54), fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.01em", wordBreak: "break-word" }}>{inputs.title}</div>
        {inputs.pay ? <div style={{ display: "flex", fontSize: paySize(inputs.pay, 34), fontWeight: 800, lineHeight: 1.1, color: GOLD }}>{inputs.pay}</div> : null}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 6 }}>
          {inputs.place ? (
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 700, lineHeight: 1.2 }}>
              <Icon paths={PIN} circle />
              <span>{inputs.place}</span>
            </div>
          ) : null}
          {inputs.employer ? (
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 700, lineHeight: 1.2 }}>
              <Icon paths={BUILDING} />
              <div style={{ display: "flex", gap: 8 }}>
                <span style={{ color: "#B9C6D3", fontWeight: 600 }}>Employer:</span>
                <span>{inputs.employer}</span>
              </div>
            </div>
          ) : null}
        </div>
        <GlimtPill />
      </div>
    </Board>
  );
}

/** A closed job or a job not found (ORDER 652): the plain tile with the page's own words, nothing of the advert. */
export function PlainShareCard({ words }: { words: string }) {
  return (
    <Board centred>
      <Tile words={words} place="" sign={false} />
    </Board>
  );
}
