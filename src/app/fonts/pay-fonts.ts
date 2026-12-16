import localFont from "next/font/local";

/*
 * The site's faces, served from our own host. next/font/google downloads them
 * from Google at every build, and an answer it could not read failed the
 * production build ("next/font/google queries have exactly one entry") many
 * times between 28 November and 16 December 2026. Never go back to it: a build
 * must not depend on another host. These are the files Google served.
 *
 * One face is two files, picked per letter by unicode-range: latin, and
 * latin-ext for Polish, Romanian and Baltic letters. globals.css joins the two
 * into the variable the pages read (.site-faces, .pay-faces). The size-matched
 * fallback sits only on the second, so it stays last in the list.
 * Every value is a literal because next/font reads them at build time.
 */

const paySansLatin = localFont({
  src: "./inter-latin.woff2",
  weight: "400 900",
  style: "normal",
  variable: "--font-pay-sans-latin",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const paySansExt = localFont({
  src: "./inter-latin-ext.woff2",
  weight: "400 900",
  style: "normal",
  variable: "--font-pay-sans-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

const payMonoLatin = localFont({
  src: "./jetbrains-latin.woff2",
  weight: "500 700",
  style: "normal",
  variable: "--font-pay-mono-latin",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const payMonoExt = localFont({
  src: "./jetbrains-latin-ext.woff2",
  weight: "500 700",
  style: "normal",
  variable: "--font-pay-mono-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

export const payFontClass = ["pay-faces", paySansLatin.variable, paySansExt.variable, payMonoLatin.variable, payMonoExt.variable].join(" ");
