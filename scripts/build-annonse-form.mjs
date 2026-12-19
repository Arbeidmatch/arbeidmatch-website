// Builds the firm advert form, public/annonse-form/index.html, from the mockup
// the owner approved on 18 December 2026 (docs/mockups/firm-advert-2026-12-18.html,
// frozen byte for byte; the jobbos repository holds the same file).
//
// The form runs the approved page's own code, so it looks and behaves exactly
// as he saw it. Every change is a named patch below that must match exactly as
// many times as stated, or the build stops. What the patches do:
//   - the owner's tabs, view switches and Romanian captions are hidden;
//   - the frame fills the screen: phone layout below 900 px, desktop above;
//   - "Neste" checks the step (the mockup let him walk through without filling);
//   - invented example data is never shown (firm name, logo initials, register
//     hits, advert number); the real advert number comes from the server;
//   - sign-in and registration run against our server (a 6-digit code by
//     e-mail); the fingerprint sign-in, the package and the send are not built
//     yet and stay out of reach, as does the AI assistant;
//   - the answers are kept in the browser and as a draft on our server.
//
// Run: node scripts/build-annonse-form.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const SOURCE = join(ROOT, "docs", "mockups", "firm-advert-2026-12-18.html");
const OUT = join(ROOT, "public", "annonse-form", "index.html");
const SHA256 = "85a6d263e583860e4147a73f28cce33602a2cb220d24bee93a57867d9d814299";

const raw = readFileSync(SOURCE);
const sha = createHash("sha256").update(raw).digest("hex");
if (sha !== SHA256) throw new Error(`the frozen mockup changed: sha256 ${sha}`);
let html = raw.toString("utf8");

/** Replaces `from` with `to`, which must occur exactly `times` times. */
function patch(name, from, to, times = 1) {
  const n = html.split(from).length - 1;
  if (n !== times) throw new Error(`patch "${name}": expected ${times}, found ${n}`);
  html = html.split(from).join(to);
}

const FONT_FACES = `@font-face{font-family:'Plus Jakarta Sans';src:url(/annonse-form/jakarta-latin.woff2) format('woff2');font-weight:400 800;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Plus Jakarta Sans';src:url(/annonse-form/jakarta-latin-ext.woff2) format('woff2');font-weight:400 800;font-style:normal;font-display:swap;unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
`;

// The page itself.
patch("language", '<html lang="ro">', '<html lang="nb">');
patch("title", "<title>JobbOS în stil Glimt</title>",
  '<title>Ny stillingsannonse | ArbeidMatch</title>\n<meta name="robots" content="noindex,nofollow">\n<meta name="theme-color" content="#0D1B2A">');
html = html.replace(/<meta name="claude:search"[^>]*>\r?\n/, "");
// No font from Google: the site serves its own copy of the same face.
patch("google fonts preconnect", '<link rel="preconnect" href="https://fonts.googleapis.com">\n', "");
patch("google fonts", '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">\n', "");
patch("font faces", "<style>\n", `<style>\n${FONT_FACES}`);

// The screen: the form alone, full size.
const SCREEN_CSS = `
/* arbeidmatch.no/annonse/ny: the form alone, on the whole screen */
body>section.band:first-of-type{display:none}
body>section.band{padding:0!important}
.stage,.stage.desk{display:block!important;max-width:none!important;margin:0!important}
.side{display:none!important}
.chrome,.stage.desk .chrome{display:none!important}
.phone,.stage:not(.desk) .phone,.stage.desk .phone{border-radius:0!important;border:0!important;box-shadow:none!important;min-height:100vh;min-height:100dvh}
.stage:not(.desk) .phone{height:100vh;height:100dvh}
.aiw{display:none!important}
.pvacts [data-ps]{display:none!important}
body.am-in .pvacts [data-pc]{display:none!important}
[data-toc="19"],[data-toc="20"]{display:none!important}
[data-lfp]{display:none!important}
`;
patch("screen css", "</style>\n</head>", `${SCREEN_CSS}</style>\n</head>`);

// "Neste" checks the step: the mockup's walk-through switch starts off.
patch("check every step", "let FREE=true;", "let FREE=false;");

// The firm's own name, or nothing; never the invented one.
patch("advert number and firm name",
  'const ADID="AM-104582";',
  "let ADID=\"\";window.__setAdvertNumber=v=>{ADID=String(v||\"\")};const FN=()=>S.orgSel?(Array.isArray(S.orgSel)?S.orgSel[0]:S.orgSel.name)||'':'';");
patch("subject line without a number", "· ${ADID}».", "${ADID?' · '+ADID:''}».", 2);
patch("live card firm name", '<div class="lvf">${logoBox()}<span>Eksempel Bygg AS</span></div>', '${S.logo||FN()?`<div class="lvf">${logoBox()}<span>${esc(FN())}</span></div>`:""}');
patch("logo initials", "'EB'}</div>`;", "esc(FN().split(/\\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</div>`;");
patch("firm name fallbacks (name)", "(S.orgSel&&S.orgSel.name)||'Eksempel Bygg AS'", "FN()", 4);
patch("firm name fallbacks (row)", '(S.orgSel&&S.orgSel[0])||"Eksempel Bygg AS"', "FN()", 2);
patch("about step: name row", '${L2("Navn på bedriften","r")}<div class="ro">Eksempel Bygg AS</div>',
  '${FN()?L2("Navn på bedriften","r")+\'<div class="ro">\'+esc(FN())+\'</div>\':""}');
patch("about step: name hint", '<p class="hint">${S.orgSel?esc(S.orgSel[0]):"Eksempel Bygg AS"} · ${t("fra registeret")}</p>',
  '${FN()?\'<p class="hint">\'+esc(FN())+\' · \'+t("fra registeret")+\'</p>\':""}');
// Register hits come from the real register, not from a list of examples.
patch("no invented register hits",
  'dk:[["Eksempel Byg ApS","12345678","Vestergade 1, 8000 Aarhus C"],["Eksempel El A/S","23456789","Nørregade 4, 1165 København K"]]};',
  'dk:[["Eksempel Byg ApS","12345678","Vestergade 1, 8000 Aarhus C"],["Eksempel El A/S","23456789","Nørregade 4, 1165 København K"]]};for(const k in FIRMS)FIRMS[k].length=0;');

// The AI assistant is not built yet: no offer, no tip about it.
patch("no AI offer", "if(b.dataset.n==='1'&&i===0&&!AIOFF&&", "if(false&&b.dataset.n==='1'&&i===0&&!AIOFF&&");
patch("no AI tip", 'const tipT=n=>{if(n>=19)return "";', 'const tipT=n=>{if(n>=19||n===0)return "";');

// The page's state, for the keeper below.
patch("state handle",
  "window.__t={set:o=>{Object.assign(S,o);draw()},go:n=>{i=n;draw()},get:()=>S};",
  "window.__t={set:o=>{Object.assign(S,o);draw()},go:n=>{i=n;draw()},get:()=>S,step:()=>i,country:()=>C,setCountry:v=>{if(['no','se','dk'].includes(v)){C=v;draw()}}," +
  "logged:()=>LOGGED,miss:()=>MISS(i).length,firms:()=>FIRMS,orgRefresh:()=>{const r=document.getElementById('orgres');if(r)r.innerHTML=orgRes()}," +
  "lsent:()=>{LST=1;draw();setTimeout(()=>{const c=document.getElementById('lcode');if(c)c.focus()},60)}," +
  "verOpen:()=>{VERO=true;VST=0;draw();setTimeout(()=>{const c=document.getElementById('vcode');if(c)c.focus()},60)}," +
  "login:(o,n)=>{Object.assign(S,o);LOGGED=true;VER=true;LOGO=false;VERO=false;prev=false;PVMID=false;tab=1;i=Number.isInteger(n)?n:18;draw()}};");

// Sign-in never fills invented firm, invoice or contact data.
const INVENTED = "if(!S.orgSel)S.orgSel=FIRMS[C]&&FIRMS[C][0]||null;if(!S.invMail)S.invMail='faktura@eksempel.no';if(!S.invWay)S.invWay='E-post';if(!S.contact)S.contact='Kari Nordmann';if(!S.phone)S.phone='40000000';if(!S.email)S.email='kari@eksempel.no';";
patch("no invented sign-in data", INVENTED, "", 2);

const KEEPER = readFileSync(join(ROOT, "scripts", "annonse-form-keeper.js"), "utf8");
patch("keeper", "</body>", `<script>\n${KEEPER}</script>\n</body>`);

writeFileSync(OUT, html);
console.log(`wrote ${OUT} (${(html.length / 1024).toFixed(0)} KiB)`);
