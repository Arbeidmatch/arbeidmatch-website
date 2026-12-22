// Builds the advert form's new look (ORDER 1275 DO 7) from the mockup the owner
// approved on 22 December 2026, docs/mockups/annonse-form-2026-12-22/ (frozen
// byte for byte; branch mockups/annonse-form-2026-12-22, commit 00eeacc).
//
// The page runs the approved mockup's own code, so it looks and behaves as he
// saw it. Every change is a named patch below that must match exactly as many
// times as stated, or the build stops. Built so far:
//   - the owner's bar (with/without sign-in, desktop/phone switch) and the
//     Romanian captions are hidden, the mockup's own site header and footer too
//     (the page runs framed by /annonse/skriv, which draws the site's own);
//   - the frame fills the screen: phone layout below 900 px, desktop above;
//   - the "Mockup only: press an example link" line is gone.
// Not yet wired (the live form, scripts/build-annonse-form.mjs, still serves
// /annonse/skriv): occupations and places from the real lists, sign-in and
// registration, prices, drafts, package, send, uploads and the assistant
// connection. Until then the output goes to public/annonse-form/ny/, which
// nothing links to; the switch is writing it to public/annonse-form/index.html.
//
// Run: node scripts/build-annonse-form-v4.mjs
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DIR = join(ROOT, "docs", "mockups", "annonse-form-2026-12-22");
const OUT_DIR = join(ROOT, "public", "annonse-form", "ny");
// sha256 of the frozen page with LF line ends (def558... is the same page with CRLF).
const SHA256 = "940ee08d53cc5b49c7808304dc1cb4fa5948ccfbfb46b3eeee08de756d490be0";

let html = readFileSync(join(DIR, "index.html"), "utf8").replace(/\r\n/g, "\n");
const sha = createHash("sha256").update(html).digest("hex");
if (sha !== SHA256) throw new Error(`the frozen mockup changed: sha256 ${sha}`);

/** Replaces `from` with `to`, which must occur exactly `times` times. */
function patch(name, from, to, times = 1) {
  const n = html.split(from).length - 1;
  if (n !== times) throw new Error(`patch "${name}": expected ${times}, found ${n}`);
  html = html.split(from).join(to);
}

patch("title", "<title>Skjema for stillingsannonser - nytt utseende</title>", '<title>Ny stillingsannonse - ArbeidMatch</title>\n<meta name="robots" content="noindex">');

// The site's policy allows fonts from this site only: Inter from public/fonts.
// Inter Tight is not on the site; its headings use Inter SemiBold, a little tighter.
patch(
  "fonts from this site",
  `<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">`,
  `<style>
@font-face{font-family:Inter;src:url(/fonts/Inter-Regular.ttf) format('truetype');font-weight:400 500;font-display:swap}
@font-face{font-family:Inter;src:url(/fonts/Inter-SemiBold.ttf) format('truetype');font-weight:600;font-display:swap}
@font-face{font-family:Inter;src:url(/fonts/Inter-Bold.ttf) format('truetype');font-weight:700 800;font-display:swap}
@font-face{font-family:"Inter Tight";src:url(/fonts/Inter-SemiBold.ttf) format('truetype');font-weight:500 600;font-display:swap}
</style>`,
);

// The owner's bar, his captions and the mockup's own site header and footer.
patch(
  "screen css",
  "</style>\n</head>",
  `.mbar,.cap,#frame>header,#frame>footer{display:none!important}
body{margin:0;background:var(--bg)}
.stage{padding:0!important}
.stage .frame{max-width:none!important;border:0!important;border-radius:0!important}
.stage.phone .frame{height:100vh;height:100dvh}
</style>
</head>`,
);

// Phone layout below 900 px, desktop above (the mockup switched by hand).
patch(
  "layout by width",
  "const stage=$('stage');let w='desk';try{w=localStorage.getItem('ams-w')||w}catch(_){}",
  "const stage=$('stage');const wide=matchMedia('(min-width: 900px)');let w=wide.matches?'desk':'phone';wide.addEventListener('change',()=>{w=wide.matches?'desk':'phone';show();draw()});",
);
patch(
  "layout not kept",
  "try{localStorage.setItem('ams-w',w)}catch(_){}",
  "",
);

// The mockup's demo link in the assistant window.
patch(
  "no demo link",
  `<p class="demo"><a href="#" data-ai="demolink">Bare i skissen: trykk en eksempel-lenke</a></p>`,
  "",
);

// The live form's content keys, for drafts and sending (scripts/annonse-form-v4-map.mjs).
{
  const map = readFileSync(join(ROOT, "scripts", "annonse-form-v4-map.mjs"), "utf8").replace(/\r\n/g, "\n").replace(/^export /gm, "");
  patch("content map", "</head>", `<script>\n{\n${map}\nwindow.__amMap = { toContent, fromContent };\n}\n</script>\n</head>`);
}

for (const [from, to] of [
  ["url(img/tiler-live.webp)", "url(/annonse-form/ny/img/tiler-live.webp)"],
  ["url(img/plumbing-foreman.jpg)", "url(/annonse-form/ny/img/plumbing-foreman.jpg)"],
]) {
  const n = html.split(from).length - 1;
  if (n < 1) throw new Error(`patch "picture ${from}": not found`);
  html = html.split(from).join(to);
}

mkdirSync(join(OUT_DIR, "img"), { recursive: true });
for (const f of ["tiler-live.webp", "plumbing-foreman.jpg"]) copyFileSync(join(DIR, "img", f), join(OUT_DIR, "img", f));
writeFileSync(join(OUT_DIR, "index.html"), html);
console.log(`built public/annonse-form/ny/index.html (${html.length} bytes)`);
