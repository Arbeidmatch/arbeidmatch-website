import localFont from "next/font/local";

/*
 * ORDER 1284: the faces of the approved /jobs look (direction B, 23.12.2026):
 * Archivo for headings, Source Sans 3 for text. Served from our own host for the
 * same reason as site-fonts.ts: a build must not depend on Google answering.
 * These are the files Google served on 23.12.2026, latin and latin-ext each.
 * globals.css joins each pair into the variable the page reads (.jobs-faces).
 */

const headLatin = localFont({
  src: "./archivo-latin.woff2",
  weight: "500 700",
  style: "normal",
  variable: "--font-jobs-head-latin",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const headExt = localFont({
  src: "./archivo-latin-ext.woff2",
  weight: "500 700",
  style: "normal",
  variable: "--font-jobs-head-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

const textLatin = localFont({
  src: "./source-sans-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-jobs-text-latin",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const textExt = localFont({
  src: "./source-sans-latin-ext.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-jobs-text-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

export const jobsFontClass = ["jobs-faces", headLatin.variable, headExt.variable, textLatin.variable, textExt.variable].join(" ");
