import "server-only";

/**
 * THE PICTURE A SHARED LINK OF OUR OWN JOB SHOWS, IN THE GLIMT LOOK (ORDER 953).
 *
 * His words, 10 December 2026: "si vreau sa revizionam ce poze apar in
 * distribuire la linkurile sitului", then about the first drawing "designul
 * este oribil si nu este aliniat cu glimt", and on the redrawn boards "aprob
 * glimt dar websitul nu". Board 1 of the frozen mockup (ATS branch
 * mockups/share-pictures-jobs-2026-12-10, commit f001853ce) is what this draws:
 * 1200 x 630, padding 64, the job's square photo at 502 x 502 in a gold ring on
 * the left, the category, title, pay, place and employer on the right, then the
 * small Glimt pill.
 *
 * Every word comes from the row Glimt itself draws for the job (glimtJobOf), so
 * the link card and the feed never disagree; the sign is Glimt's own rule
 * (glimtEngagement, ORDER 852). A value the job does not have leaves its line
 * out: no pay is drawn when the advert states none.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { glimtJobOf } from "@/lib/glimt/feed-server";
import { placeOf, type GlimtJob } from "@/lib/glimt/feed";
import { jobImage, rateLine, type PublicJob } from "@/lib/jobs-fetch";

export const SHARE_WIDTH = 1200;
export const SHARE_HEIGHT = 630;

export const PAD = 64;
export const PHOTO = 502;
/** The right column: what is left of 1200 after the padding, the photo and the gap. */
export const TEXT_WIDTH = SHARE_WIDTH - PAD * 2 - PHOTO - PAD;

export const GOLD = "#E2C472";

export type ShareInputs = {
  category: string;
  title: string;
  /** The job's own pay line, or null when the advert states none: then the line is left out. */
  pay: string | null;
  place: string;
  employer: string;
  /** Glimt's sign for the job; null draws none. */
  sign: GlimtJob["engagement"];
  photo: string;
};

/**
 * What the picture says about a job. `boardJob` is the job as the board list
 * (and so Glimt) carries it, which is the one that knows who employs; the
 * single-job answer is the fallback when the job is not on the board.
 */
export function shareInputs(job: PublicJob, boardJob?: PublicJob | null): ShareInputs {
  const source = boardJob ?? job;
  const g = glimtJobOf(source);
  return {
    category: g.industry.trim(),
    title: g.title,
    pay: rateLine(source),
    place: placeOf(g),
    employer: g.employer,
    sign: g.engagement,
    // Glimt's photo for the job; the page's own picture when the board has none.
    photo: boardJob?.image_url ? g.photo : jobImage(job),
  };
}

/** A short value that changes whenever anything drawn changes, for the picture's address. */
export function shareVersion(inputs: ShareInputs): string {
  return createHash("sha1").update(JSON.stringify(inputs)).digest("hex").slice(0, 12);
}

/**
 * An estimate of a text's width in em of Plus Jakarta Sans ExtraBold, kept on
 * the wide side so a line it says fits does fit.
 */
export function textEm(text: string): number {
  let em = 0;
  for (const ch of text) {
    if (ch === " ") em += 0.27;
    else if (/[iljtfr'.,:;!|()\-]/.test(ch)) em += 0.36;
    else if (/[mwMW]/.test(ch)) em += 0.9;
    else if (/[A-Z0-9]/.test(ch)) em += 0.7;
    else em += 0.61;
  }
  return em;
}

/** Lines a text breaks into at a size, word by word, as the picture's renderer wraps it. */
export function wrapLines(text: string, size: number, width = TEXT_WIDTH): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && textEm(next) * size > width) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const TITLE_SIZES = [64, 60, 54, 48, 44, 40, 36, 32, 30, 28, 26, 24, 22, 20];

/**
 * The title's size: the mockup's 60 px when it fits, smaller until it takes at
 * most three lines and no single word runs past the column. Never cut with dots.
 * `start` and `width` are the largest size and the column of another board (ORDER 954).
 */
export function titleSize(title: string, start = 60, width = TEXT_WIDTH): number {
  const sizes = TITLE_SIZES.filter((s) => s <= start);
  for (const size of sizes) {
    const lines = wrapLines(title, size, width);
    const widest = Math.max(0, ...title.split(/\s+/).map((w) => textEm(w) * size));
    if (lines.length <= 3 && widest <= width) return size;
  }
  return sizes[sizes.length - 1];
}

/** The pay's size: the mockup's 44 px (`max`), smaller only when the line would not fit on one row. */
export function paySize(pay: string, max = 44): number {
  const fit = Math.floor(TEXT_WIDTH / textEm(pay));
  return Math.max(28, Math.min(max, fit));
}

const FONT_DIR = join(process.cwd(), "src", "lib", "share-picture", "fonts");

/** Plus Jakarta Sans, the site's own family, at the three weights the picture uses (SIL OFL, fonts/OFL.txt). */
export async function shareFonts() {
  const [semi, bold, extra] = await Promise.all(
    ["PlusJakartaSans-SemiBold.ttf", "PlusJakartaSans-Bold.ttf", "PlusJakartaSans-ExtraBold.ttf"].map((f) => readFile(join(FONT_DIR, f))),
  );
  return [
    { name: "Plus Jakarta Sans", data: semi, weight: 600 as const, style: "normal" as const },
    { name: "Plus Jakarta Sans", data: bold, weight: 700 as const, style: "normal" as const },
    { name: "Plus Jakarta Sans", data: extra, weight: 800 as const, style: "normal" as const },
  ];
}

const STAR = "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";
export const PIN = ["M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"];
export const BUILDING = ["M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z", "M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2", "M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2", "M10 6h4", "M10 10h4", "M10 14h4", "M10 18h4"];

export function Icon({ paths, circle }: { paths: string[]; circle?: boolean }) {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
      {circle ? <circle cx="12" cy="10" r="3" /> : null}
    </svg>
  );
}

/** Glimt's sign (EngagementSign), drawn at the picture's scale: gold "We employ", dark "We recruit", or nothing. */
function Sign({ sign }: { sign: ShareInputs["sign"] }) {
  if (sign === "staffing") {
    return (
      <div style={{ position: "absolute", left: 18, top: 18, display: "flex", alignItems: "center", gap: 10, height: 48, padding: "0 20px", borderRadius: 999, fontSize: 19, fontWeight: 800, letterSpacing: "0.06em", color: "#0D1B2A", background: "linear-gradient(180deg, #F0D58A, #C9A84C)", boxShadow: "0 0 0 3px #0D1B2A" }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="#0D1B2A" stroke="#0D1B2A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d={STAR} />
        </svg>
        WE EMPLOY
      </div>
    );
  }
  if (sign === "recruitment") {
    return (
      <div style={{ position: "absolute", left: 18, top: 18, display: "flex", alignItems: "center", height: 44, padding: "0 20px", borderRadius: 999, fontSize: 18, fontWeight: 800, letterSpacing: "0.06em", color: "#F1DC9A", background: "rgba(13,27,42,.88)", boxShadow: `0 0 0 2px ${GOLD}` }}>
        WE RECRUIT
      </div>
    );
  }
  return null;
}

/** Board 1 of the frozen mockup. `photoSrc` is the photo as a data address, already fetched. */
export function GlimtShareCard({ inputs, photoSrc }: { inputs: ShareInputs; photoSrc: string }) {
  const tSize = titleSize(inputs.title);
  return (
    <div
      style={{
        width: SHARE_WIDTH,
        height: SHARE_HEIGHT,
        display: "flex",
        gap: PAD,
        padding: PAD,
        fontFamily: "Plus Jakarta Sans",
        color: "#fff",
        backgroundColor: "#0B131D",
        backgroundImage:
          "radial-gradient(ellipse 70% 80% at 78% 0%, rgba(150,98,48,.42), rgba(150,98,48,0) 60%), radial-gradient(ellipse 60% 60% at 10% 100%, rgba(30,58,92,.5), rgba(30,58,92,0) 70%), linear-gradient(180deg, #131C28, #050B12)",
      }}
    >
      {/* The 3 px gold ring outside the 502 px photo, as a border: the renderer draws a spread shadow too thin. */}
      <div style={{ position: "relative", display: "flex", width: PHOTO + 6, height: PHOTO + 6, margin: -3, flex: "none", borderRadius: 33, overflow: "hidden", border: `3px solid ${GOLD}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the picture renderer, not a page */}
        <img src={photoSrc} width={PHOTO} height={PHOTO} alt="" style={{ width: PHOTO, height: PHOTO, objectFit: "cover", borderRadius: 30 }} />
        <Sign sign={inputs.sign} />
      </div>
      <div style={{ display: "flex", flex: 1, minWidth: 0, flexDirection: "column", justifyContent: "center", gap: 18 }}>
        {inputs.category ? (
          <div style={{ display: "flex", fontSize: 20, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD }}>{inputs.category}</div>
        ) : null}
        <div style={{ display: "flex", fontSize: tSize, fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.01em", wordBreak: "break-word" }}>{inputs.title}</div>
        {inputs.pay ? <div style={{ display: "flex", fontSize: paySize(inputs.pay), fontWeight: 800, lineHeight: 1.1, color: GOLD }}>{inputs.pay}</div> : null}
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
    </div>
  );
}

/** The small Glimt pill under the facts, on every board. */
export function GlimtPill() {
  return (
    <div style={{ display: "flex", paddingTop: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, height: 44, padding: "0 20px", borderRadius: 999, fontSize: 20, fontWeight: 800, background: "rgba(13,27,42,.7)", boxShadow: "0 0 0 1px rgba(255,255,255,.14)" }}>
        <div style={{ width: 10, height: 10, borderRadius: 5, background: GOLD }} />
        Glimt
      </div>
    </div>
  );
}
