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
//   - sign-in, registration, package, summary and send run against our server
//     (a 6-digit code by e-mail; prices by the Bransje's tier); the firm's own AI
//     assistant connects at arbeidmatch.no/mcp and writes the draft (ORDER 1201);
//   - the answers are kept in the browser and as a draft on our server.
//
// Run: node scripts/build-annonse-form.mjs
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const SOURCE = join(ROOT, "docs", "mockups", "firm-advert-2026-12-18.html");
const OUT = join(ROOT, "public", "annonse-form", "index.html");
const PANEL_OUT = join(ROOT, "public", "annonse-panel", "index.html");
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

// The lists the form uses (occupations, places), for the assistant connection's
// tools (src/lib/annonse/ai/): read out of the same frozen page, so they cannot drift.
function literalAfter(name) {
  const at = html.indexOf(`const ${name}=`);
  if (at < 0) throw new Error(`form data: ${name} not found`);
  let i = at + name.length + 7;
  const open = html[i];
  const close = open === "[" ? "]" : open === "{" ? "}" : null;
  if (!close) throw new Error(`form data: ${name} is not a literal`);
  let depth = 0;
  let quote = null;
  for (let j = i; j < html.length; j++) {
    const c = html[j];
    if (quote) {
      if (c === "\\") j++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) return JSON.parse(html.slice(i, j + 1));
  }
  throw new Error(`form data: ${name} not closed`);
}
{
  const roles = literalAfter("ROLE").map((r) => [r[0], r[1]]);
  const groups = literalAfter("ESC");
  const places = literalAfter("PL").map((p) => p.split("|").slice(0, 2));
  const pcmAt = html.indexOf("const PCM={};\"");
  const pcmEnd = html.indexOf("\".split(','", pcmAt);
  if (pcmAt < 0 || pcmEnd < 0) throw new Error("form data: PCM not found");
  const postcodes = {};
  for (const x of html.slice(pcmAt + 14, pcmEnd).split(",")) postcodes[x.slice(0, 4)] = parseInt(x.slice(4), 36);
  const groupNames = Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.no]));
  const DATA = join(ROOT, "src", "lib", "annonse", "ai", "form-data.json");
  mkdirSync(dirname(DATA), { recursive: true });
  writeFileSync(DATA, JSON.stringify({ roles, groups: groupNames, places, postcodes }));
  console.log(`wrote ${DATA} (${roles.length} occupations, ${places.length} places, ${Object.keys(postcodes).length} postcodes)`);
}

// The page itself.
patch("language", '<html lang="ro">', '<html lang="nb">');
// The brief (ORDER 1275): one text, scripts/annonse-form-brief.js, shown in the sheet and
// sent to the assistant, in the page's language; the assistant reaches nothing but this
// firm's draft, so the sheet lists only what the connection does now.
{
  const from = 'const prompt=`<p><b>${t("Hjelp meg å skrive en stillingsannonse på ArbeidMatch som får de beste fagfolkene til å søke.")}</b></p><ol>';
  const at = html.indexOf(from);
  const end = html.indexOf("</ol>`;", at);
  if (at < 0 || end < 0 || html.indexOf(from, at + 1) >= 0) throw new Error('patch "brief: one text": not found exactly once');
  html = html.slice(0, at) + 'const prompt=(window.__aiBriefHtml?window.__aiBriefHtml():"");' + html.slice(end + 7);
}
patch("connection does six things: no firm facts, no register",
  '["▣","Det vi allerede vet om dere","Firmaprofilen og tidligere annonser, så dere slipper å skrive det på nytt."],["⌕","Firmaet fra registeret","Navn, organisasjonsnummer og adresse fra det offentlige firmaregisteret."],', "");
patch("connection does six things: count", "Åtte ting, forklart kort", "Seks ting, forklart kort", 2);
patch("connection does six things: count translated", '{"se":"Åtta saker, kort förklarade","dk":"Otte ting, kort forklaret","en":"Eight things, briefly explained"}',
  '{"se":"Sex saker, kort förklarade","dk":"Seks ting, kort forklaret","en":"Six things, briefly explained"}');
patch("consent: what the yes covers (ORDER 1334)",
  '<ul class="aiok"><li>${t("Lage og endre utkast til annonser")}</li><li>${t("Se visninger og klikk for egne annonser")}</li><li>${t("Bruke annonser fra pakken dere har kjøpt, når dere bekrefter i Min side")}</li></ul>',
  '<ul class="aiok"><li>${t("Lagre utkast til annonser og forespørsler for firmaet")}</li><li>${t("Se status, visninger og klikk på firmaets egne annonser")}</li><li>${t("Hente priser og regler")}</li></ul>');
patch("consent: what the assistant cannot do (ORDER 1334)",
  '<ul class="aino"><li>${t("Ingen tilgang til andre firmaer, kandidater eller fakturaer")}</li><li>${t("Kan aldri publisere uten at vi har godkjent annonsen")}</li></ul>',
  '<ul class="aino"><li>${t("Publisere, sende eller kjøpe noe")}</li><li>${t("Se kandidater, fakturaer eller andre firmaer")}</li></ul>');
patch("paste the assistant's draft into the sheet", '<p class="aifree2">${t("Gratis: assistenten er deres egen.")}</p>',
  '<p class="aifree2">${t("Gratis: assistenten er deres egen.")}</p>${window.__aiPasteHtml?window.__aiPasteHtml():""}');
patch("title", "<title>JobbOS în stil Glimt</title>",
  '<title>Ny stillingsannonse | ArbeidMatch</title>\n<meta name="robots" content="noindex,nofollow">\n<meta name="theme-color" content="#0D1B2A">\n<base target="_top">');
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
body:not(.am-pk) [data-lfp]{display:none!important}
.adlink code{display:none!important}
.confsheet{box-sizing:border-box;max-height:min(100%,calc(100dvh - 24px));overflow-y:auto;overscroll-behavior:contain}
.confsheet>.calfoot{position:sticky;bottom:-16px;z-index:2;margin:10px -18px -16px;padding:12px 18px 16px;background:#16273d}
.aiws2>.calfoot{background:#0f1e31}
.stage.desk .confsheet{position:fixed}
/* phone: the question and its options on one screen */
.stage:not(.desk) .head .q{font-size:25px!important;line-height:1.14!important;margin:0 0 8px!important}
.stage:not(.desk) .head .hint{font-size:14px!important;line-height:1.42!important}
.stage:not(.desk) .head{margin-bottom:12px!important}
.stage:not(.desk) .head .eu{margin-bottom:10px!important}
.stage:not(.desk) .cty{gap:8px}
.stage:not(.desk) .cty button{padding:11px 16px}
.stage:not(.desk) .chip{min-height:44px!important}
.stage:not(.desk) .dock{padding-top:10px!important;padding-bottom:12px!important}
.stage:not(.desk) .dock .nav{margin-top:6px!important}
.stage .chips:has([data-k=payKind]){grid-template-columns:1fr!important}
.stage .chips:has([data-k=payKind]) .chip{grid-column:auto!important}
/* His word, 19 December 2026: no scroll where the options fit. On a phone the space above the question and around
   the card is tightened, and the card takes the room that is left, so three countries and the AI offer fit. */
.stage:not(.desk) .phone{padding-top:6px!important}
.stage:not(.desk) .bar{padding-top:6px!important}
.stage:not(.desk) .head{padding-top:6px!important}
.stage:not(.desk) .card{margin-top:8px!important;max-height:none!important;flex:1 1 auto;min-height:0;padding-top:12px!important}
.stage:not(.desk) .aiw{margin-bottom:6px!important;padding-top:6px!important;padding-bottom:6px!important}
.stage:not(.desk) .dock{margin-top:8px!important;padding-bottom:10px!important}
.stage:not(.desk) .head{margin-bottom:10px!important}
.aiguide{margin-top:6px!important}
.aiguide a{color:#f0d78c;font-weight:600;text-decoration:underline;text-underline-offset:3px}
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

// "La AI-en deres skrive annonsen" (ORDER 1201): the firm's own assistant, connected
// at arbeidmatch.no/mcp, writes the draft. The page's own sheets stay as drawn; the
// scripted demo chat and its invented answers give way to the real draft.
function patchBetween(name, from, until, to) {
  const a = html.indexOf(from);
  const b = html.indexOf(until, a + from.length);
  if (a < 0 || b < 0 || html.indexOf(from, a + 1) >= 0) throw new Error(`patch "${name}": not found once`);
  html = html.slice(0, a) + to + html.slice(b);
}
patch("ai handle",
  "let AICOPY=false,AIS=[],AICO=null,AIW=null,AIBY=null,AIWSEL=null,AIRUN=null,AIPH=0,AIDONE=null;",
  "let AICOPY=false,AIS=[],AICO=null,AIW=null,AIBY=null,AIWSEL=null,AIRUN=null,AIPH=0,AIDONE=null,AINR='';" +
  "window.__ai={state:()=>({w:AIW,sel:AIWSEL,run:AIRUN,auth:AIAUTH,ast:AIAST,co:AICO,logged:LOGGED})," +
  "open:k=>{AIW=true;if(k)AIWSEL=k;draw()},close:()=>{AIW=null;AIRUN=null;AIWSEL=null;AIPH=0;AIAUTH=null;AIAST=0;draw()}," +
  "auth:(v,st)=>{AIAUTH=v;AIAST=st;draw()},ready:nr=>{AINR=String(nr||'');AIPH=7;draw()}," +
  "setS:a=>{AIS=a;draw()},co:k=>{AICO=k;draw()},done:k=>{AICO=null;AIDONE=k;draw()}};");
patch("address for every assistant",
  '${sel==="other"?`<p class="ailab">${t("Koble til med denne adressen")}',
  '${sel?`<p class="ailab">${t("Koble til med denne adressen")}');
// His ask, 20 December 2026: the firm's guide to the AI advert, linked from the assistant sheet in its language.
patch("guide link",
  'Det virker med alle assistenter som støtter det, for eksempel Gemini, Mistral og Perplexity.")}</p>',
  'Det virker med alle assistenter som støtter det, for eksempel Gemini, Mistral og Perplexity.")}</p><p class="aisub aiguide"><a href="/annonse/ai${L!=="no"?"?lang="+L:""}" target="_top">${({en:"How it works, step by step",se:"Så gör ni, steg för steg",dk:"Sådan gør I, trin for trin"})[L]||"Slik gjør dere det, steg for steg"}</a></p>');
patch("connection address", 'const MCPURL="https://arbeidmatch.no/mcp";', 'const MCPURL="https://www.arbeidmatch.no/mcp";');
patch("open the assistant",
  "if(q('[data-aiopen]')){if(!AIWSEL)return;AIRUN=AIWSEL;AIPH=0;draw();",
  "if(q('[data-aiopen]')){if(!AIWSEL)return;AIRUN=AIWSEL;AIPH=0;draw();if(window.__aiOpen)window.__aiOpen(AIRUN);return;");
patchBetween("real draft, no demo chat", "const m=[];\nm.push(`<div class=\"aimsg me\">", 'body=`<div class="aihead"><i class="ailogo ail-${run}"',
  "const m=[];if(AIPH<7){m.push(`<div class=\"aimsg ai\"><div>${t(\"Skriv nå til\")} ${nm}:<div class=\"aibub\"><span>${t(\"Legg ut en annonse for to tømrere i Trondheim, fast stilling, 285 kr timen.\")}</span></div></div></div>`);m.push(`<div class=\"aimsg ai\"><span class=\"aidots\"><i></i><i></i><i></i></span></div>`)}" +
  "else m.push(`<div class=\"aimsg ai\"><div>${t(\"Utkastet er lagret hos ArbeidMatch som\")} <b>${esc(AINR)}</b>. ${t(\"Dere velger bare pakke og sender.\")}</div></div>`);\n");
patchBetween("the draft, not invented answers", "if(q('[data-aiseen]')){const k=AIRUN;", "AIW=null;AIRUN=null;AIWSEL=null;AIPH=0;AIBY=k;",
  "if(q('[data-aiseen]')){const k=AIRUN;if(!window.__aiDraft)return;Object.assign(S,window.__aiDraft);");

// Prices follow the price tier of the advert's Bransje (his decision of 19 December
// 2026: the tiers stay). The table below is the database's (jobbos.price_list) as a
// first paint; the keeper replaces it with the live rows, and the server prices the
// order again from the database when it is sent.
const TIERS = {
  1: { basis: { 15: 2400, 30: 3900, 60: 6250, 90: 7800 }, synlig: { 15: 3300, 30: 5400, 60: 8650, 90: 10800 }, maks: { 15: 4650, 30: 7650, 60: 12250, 90: 15300 } },
  2: { basis: { 15: 2500, 30: 4100, 60: 6550, 90: 8200 }, synlig: { 15: 3450, 30: 5650, 60: 9050, 90: 11350 }, maks: { 15: 4900, 30: 8050, 60: 12850, 90: 16050 } },
  3: { basis: { 15: 3150, 30: 5100, 60: 8150, 90: 10200 }, synlig: { 15: 4300, 30: 7050, 60: 11300, 90: 14150 }, maks: { 15: 6100, 30: 10000, 60: 16000, 90: 20000 } },
  4: { basis: { 15: 3400, 30: 5550, 60: 8850, 90: 11100 }, synlig: { 15: 4700, 30: 7700, 60: 12250, 90: 15400 }, maks: { 15: 6600, 30: 10900, 60: 17400, 90: 21800 } },
};
// The Bransjer and their tiers of 22 December 2026 (jobbos 028): by how hard the
// trade is to fill. Bil og verksted (mechanics) is new. Helse og omsorg stays for firms
// that advertise themselves; we do not staff or recruit in it (his words, 22.12.2026).
const DEPT_TIER = {
  "Bil og verksted": 4, "Bygg og anlegg": 3, "Elektro": 4, "Helse og omsorg": 4, "Hotell, restaurant og service": 1, "Håndverk": 3,
  "Industri og produksjon": 2, "Landbruk, skog og fiske": 1, "Metall og mekanisk": 3, "Renhold og avfall": 1, "Transport og logistikk": 2,
};
patch("bransje names",
  '"Helse og omsorg":{"se":"V\u00e5rd och omsorg","dk":"Sundhed og omsorg","en":"Health and care"}',
  '"Bil og verksted":{"se":"Fordon och verkstad","dk":"Bil og v\u00e6rksted","en":"Automotive and workshop"},"Helse og omsorg":{"se":"V\u00e5rd och omsorg","dk":"Sundhed og omsorg","en":"Health and care"}');
patch("bransje list",
  '"Bygg og anlegg","Elektro","Helse og omsorg",',
  '"Bil og verksted","Bygg og anlegg","Elektro","Helse og omsorg",');
patch("bransje of mechanics",
  "if(u.startsWith('933'))return 'Transport og logistikk';const g=",
  "if(u.startsWith('933'))return 'Transport og logistikk';if(u.startsWith('723'))return 'Bil og verksted';const g=");
patch("tier prices",
  "const price=(k,d)=>k===\"rek\"?t(\"Pris etter avtale\"):(d?kr(PR[k][d]):t(\"fra\")+\" \"+kr(PR[k][15]));",
  `let PRT=${JSON.stringify(TIERS)};const DT=${JSON.stringify(DEPT_TIER)};const TIER=()=>DT[curDep()]||2;const PRX=()=>PRT[TIER()]||PRT[2];window.__setPrices=(p,d)=>{if(p&&p[1])PRT=p;if(d)Object.assign(DT,d);draw()};` +
  "const price=(k,d)=>k===\"rek\"?t(\"Pris etter avtale\"):(d?kr(PRX()[k][d]):t(\"fra\")+\" \"+kr(PRX()[k][15]));");

// The page's state, for the keeper below.
patch("state handle",
  "window.__t={set:o=>{Object.assign(S,o);draw()},go:n=>{i=n;draw()},get:()=>S};",
  "window.__t={set:o=>{Object.assign(S,o);draw()},go:n=>{i=n;draw()},get:()=>S,step:()=>i,country:()=>C,lang:()=>L,roles:()=>ROLE,placeList:()=>PL,setCountry:v=>{if(['no','se','dk'].includes(v)){C=v;draw()}}," +
  "logged:()=>LOGGED,miss:()=>MISS(i).length,firms:()=>FIRMS,orgRefresh:()=>{const r=document.getElementById('orgres');if(r)r.innerHTML=orgRes()}," +
  "lsent:()=>{LST=1;draw();setTimeout(()=>{const c=document.getElementById('lcode');if(c)c.focus()},60)}," +
  "verOpen:()=>{VERO=true;VST=0;draw();setTimeout(()=>{const c=document.getElementById('vcode');if(c)c.focus()},60)}," +
  "login:(o,n)=>{Object.assign(S,o);LOGGED=true;VER=true;LOGO=false;VERO=false;prev=false;PVMID=false;tab=1;i=Number.isInteger(n)?n:19;draw()}," +
  "tr:x=>t(x),addTr:o=>{for(const [k,v] of Object.entries(o))TR[k]=Object.assign({},TR[k]||{},v)}," +
  "dept:()=>curDep()||null,priceNow:()=>S.pk&&S.pk!=='rek'&&S.days?PRX()[S.pk][S.days]:null,fb:()=>FB," +
  "sent:()=>{SENTAT=new Date();CONFO=false;i=steps.length-1;draw()}," +
  "pkOffer:()=>{LOGO=false;VERO=true;VST=1;prev=false;tab=1;i=16;draw()},pkClose:()=>{PKEY=true;VERO=false;i=19;draw()}," +
  // The assistant's draft opens as the page opened its own demo draft: the preview, then the package.
  "aiShow:o=>{Object.assign(S,o||{});AIW=null;AIRUN=null;AIWSEL=null;AIPH=0;i=18;PVMID=true;prev=true;SENT=false;A={};tab=2;open=false;document.querySelectorAll('[role=tab]').forEach(x=>x.setAttribute('aria-selected',x.id==='t'+tab));draw()}};");

// Sign-in never fills invented firm, invoice or contact data.
const INVENTED = "if(!S.orgSel)S.orgSel=FIRMS[C]&&FIRMS[C][0]||null;if(!S.invMail)S.invMail='faktura@eksempel.no';if(!S.invWay)S.invWay='E-post';if(!S.contact)S.contact='Kari Nordmann';if(!S.phone)S.phone='40000000';if(!S.email)S.email='kari@eksempel.no';";
patch("no invented sign-in data", INVENTED, "", 2);

// The summary of "Vi rekrutterer for dere" names it (the mockup read a package that does not exist there).
patch("recruit summary row", 'row("Pakke",S.pk?t(PK[S.pk][0])', 'row("Pakke",S.pk?t(S.pk==="rek"?"Vi rekrutterer for dere":PK[S.pk][0])');
patch("terms link", `<a href="#" onclick="return false">\${t('vilkårene for annonser')}</a>`, `<a href="/annonse/vilkar" target="_blank" rel="noopener">\${t('vilkårene for annonser')}</a>`);
patch("privacy link", `<a href="#" onclick="return false">\${t('personvernerklæringen')}</a>`, `<a href="/privacy" target="_blank" rel="noopener">\${t('personvernerklæringen')}</a>`);

// Advert bundles: the adverts left in the firm's bundles and until when, for the
// form's package step and for the panel.
patch("bundle handle", "let BUND=0,BUNDO=null;",
  "let BUND=0,BUNDO=null,BUNDU='';window.__b={set:(n,u)=>{BUND=n||0;BUNDU=u||'';BUNDO=null;draw()},open:()=>BUNDO,close:()=>{BUNDO=null;draw()}};");
// After sending, the firm finds its adverts in its panel.
patch("panel link after sending", '<button class="go" data-prev="1">${t("Se annonsen")}</button></div>',
  '<button class="go" data-prev="1">${t("Se annonsen")}</button></div>${LOGGED?\'<p class="hint"><a href="/annonse/min-side">Mine annonser ›</a></p>\':""}');

// The firm's panel (Min side, Annonser) is the approved page's third tab, built
// from the same page with its own keeper: the firm's real adverts and bundles;
// the parts that need data or services that do not exist yet (statistics,
// sources, the AI assistant, boosts, past adverts, invoices) are left out.
let panel = html;
function panelPatch(name, from, to, times = 1) {
  const n = panel.split(from).length - 1;
  if (n !== times) throw new Error(`panel patch "${name}": found ${n} times, expected ${times}`);
  panel = panel.split(from).join(to);
}
function panelCut(name, from, until) {
  const a = panel.indexOf(from);
  const b = panel.indexOf(until, a);
  if (a < 0 || b < 0 || panel.indexOf(from, a + 1) >= 0) throw new Error(`panel cut "${name}": not found once`);
  panel = panel.slice(0, a) + panel.slice(b);
}
panelPatch("panel title", "<title>Ny stillingsannonse | ArbeidMatch</title>", "<title>Mine annonser | ArbeidMatch</title>");
panelPatch("panel tab", "let i=0,tab=1,open=false;", "let i=0,tab=3,open=false;");
panelPatch("panel fills the screen", "</style>\n</head>", ".phone,.stage.desk .phone,.stage:not(.desk) .phone{min-height:100vh!important;min-height:100dvh!important;height:auto!important}</style>\n</head>");
panelPatch("real adverts",
  "<div class=\"dad\"><div class=\"dadt\"><b>${esc(t(S.title||'Maler'))}</b><span>${t('Annonse-ID')} <code>${ADID}</code> · ${t('Synlig')}, 30 ${t('dager')} · ${t('16 dager igjen')}</span></div><span class=\"stt live\">${t('Publisert')}</span></div>",
  "${window.__PADS?window.__PADS():''}");
panelCut("no statistics or sources", "\n  ${boostOn}", "<p class=\"dsec\">${t('AI-assistent')}</p>");
panelCut("no boosts", "<p class=\"dsec\">${t('Mer synlighet')}</p>", "<p class=\"dsec\">${t('Annonsepakker')}</p>");
panelPatch("connected assistants from the server",
  "${AIS.map(k=>`<div class=\"air\"><b>${AIN[k]}</b><span>${t('Tilkoblet')} 18.12.2026 · ${t('Lage utkast og se tall')}</span><button class=\"back\" data-aioff=\"${k}\">${t('Koble fra')}</button></div>`).join('')}",
  "${(window.__AIG||[]).map(g=>`<div class=\"air\"><b>${AIN[g.kind]||esc(g.name)}</b><span>${t('Tilkoblet')} ${g.date} · ${t('Skrive utkast')}</span><button class=\"back\" data-aioff=\"${g.id}\">${t('Koble fra')}</button></div>`).join('')}");
// A bundle is bought for a Bransje (the owner's decision, 22 December 2026): its
// prices are that Bransje's tier, chosen above the two bundles (window.__PBR, set
// by the keeper). Without offers from the server, the firm's tier as before.
panelPatch("bundle prices at the chosen Bransje's tier", "const full=4400*n,pr=Math.round(full*(100-p)/100);",
  "const PB=window.__PB||null;const OF=PB&&(PB.offers||[]).find(o=>o.bransje===window.__PBR)||null;" +
  "const pr=OF?(n===5?OF.price5:OF.price10):PB?(n===5?PB.price5:PB.price10):Math.round(PRX().synlig[30]*n*(100-p)/100);" +
  "const full=OF?(OF.tier===PB.tier?PB.synlig30*n:Math.round(pr*100/(100-p))):(PB?PB.synlig30:PRX().synlig[30])*n;");
panelPatch("bundle Bransje words", "let BUND=0,BUNDO=null,BUNDU='';",
  "let BUND=0,BUNDO=null,BUNDU='';for(const [k,v] of Object.entries({" +
  '"Pakken gjelder alle stillinger i denne bransjen og i bransjer som koster det samme eller mindre.":{' +
  '"se":"Paketet g\u00e4ller alla tj\u00e4nster i denna bransch och i branscher som kostar lika mycket eller mindre.",' +
  '"dk":"Pakken g\u00e6lder alle stillinger i denne branche og i brancher, der koster det samme eller mindre.",' +
  '"en":"The bundle covers every position in this trade and in trades that cost the same or less."}' +
  "}))TR[k]=Object.assign({},TR[k]||{},v);");
panelPatch("bundle Bransje choice", "<p class=\"dsec\">${t('Annonsepakker')}</p>",
  "<p class=\"dsec\">${t('Annonsepakker')}</p>${((window.__PB&&window.__PB.offers)||[]).length?`<div style=\"grid-column:1/-1\">" +
  "<p class=\"dsec\" style=\"margin:0 0 6px\">${t('Bransje')}</p>" +
  "<div class=\"chips\" role=\"group\" aria-label=\"${t('Bransje')}\">${window.__PB.offers.map(o=>`<button type=\"button\" class=\"chip\" data-pbr=\"${esc(o.bransje)}\" aria-pressed=\"${o.bransje===window.__PBR}\">${esc(t(o.bransje))}</button>`).join('')}</div>" +
  "<p style=\"margin:0 0 10px;color:#b8c6d6;font-size:14px\">${t('Pakken gjelder alle stillinger i denne bransjen og i bransjer som koster det samme eller mindre.')}</p></div>`:''}");
panelPatch("bundle Bransje in the confirmation", "<p class=\"q\">${t('Kjøpe')} ${BUNDO} ${t('annonser')}?</p>",
  "<p class=\"q\">${t('Kjøpe')} ${BUNDO} ${t('annonser')}?</p>${window.__PBR?`<p style=\"margin:0 0 8px\">${t('Bransje')}: ${esc(t(window.__PBR))}</p>`:''}");
panelPatch("bundle valid until", "${t('gyldig til')} 18.12.2027", "${t('gyldig til')} ${BUNDU}");
panelCut("no past adverts or invoices yet", "<p class=\"dsec\">${t('Tidligere annonser')}</p>", "\n  </div>${BUNDO?");
// The draft parser (ORDER 1275) runs in the browser only, as window.__draftParse.
const DRAFT_PARSER = `window.__draftParse=(()=>{\n${readFileSync(join(ROOT, "scripts", "annonse-form-draft.mjs"), "utf8").replace(/^export /gm, "")}\nreturn { parseDraftBlock, decodeDraftHash };\n})();`;
const BRIEF = readFileSync(join(ROOT, "scripts", "annonse-form-brief.js"), "utf8");
const PANEL_KEEPER = BRIEF + "\n" + readFileSync(join(ROOT, "scripts", "annonse-panel-keeper.js"), "utf8") + "\n" + readFileSync(join(ROOT, "scripts", "annonse-panel-ai.js"), "utf8");
panelPatch("panel keeper", "</body>", `<script>\n${PANEL_KEEPER}</script>\n</body>`);
mkdirSync(dirname(PANEL_OUT), { recursive: true });
writeFileSync(PANEL_OUT, panel);
console.log(`wrote ${PANEL_OUT} (${(panel.length / 1024).toFixed(0)} KiB)`);

const KEEPER = readFileSync(join(ROOT, "scripts", "annonse-form-keeper.js"), "utf8") + "\n" + BRIEF + "\n" + DRAFT_PARSER + "\n" + readFileSync(join(ROOT, "scripts", "annonse-form-ai.js"), "utf8") + "\n" + readFileSync(join(ROOT, "scripts", "annonse-form-polish.js"), "utf8");
patch("fill it in yourself, in every language", '${t("Fyll ut selv")}', '${({se:"Fyll i själv",dk:"Udfyld selv",en:"Fill it in myself"})[L]||t("Fyll ut selv")}');
patch("upload logo, in every language", '${logoBox()}Last opp logo<input', '${logoBox()}${t("Last opp logo")}<input');
patch("upload photo, in every language", '${photoBox()}Last opp bilde til annonsen<input', '${photoBox()}${t("Last opp bilde til annonsen")}<input');
// The owner's package rules of 22 December 2026: Synlig is "Anbefalt" (no data says
// it is the most chosen), a link to the firm's own application form comes with Synlig
// and Maks, screening questions come with Maks. The send route refuses the rest.
patch("recommended, not most chosen: words",
  '"Mest valgt":{"se":"Mest vald","dk":"Mest valgt","en":"Most chosen"}',
  '"Anbefalt":{"se":"Rekommenderas","dk":"Anbefalet","en":"Recommended"},' +
  '"Lenke: med Synlig eller Maks":{"se":"L\u00e4nk: med Synlig eller Maks","dk":"Link: med Synlig eller Maks","en":"Link: with Visible or Max"},' +
  '"Basis: inntil 3 sp\u00f8rsm\u00e5l. Synlig: inntil 6. Maks: inntil 10.":{"se":"Bas: upp till 3 fr\u00e5gor. Synlig: upp till 6. Max: upp till 10.","dk":"Basis: op til 3 sp\u00f8rgsm\u00e5l. Synlig: op til 6. Maks: op til 10.","en":"Basic: up to 3 questions. Visible: up to 6. Max: up to 10."},' +
  '"Inntil 3 ja/nei-sp\u00f8rsm\u00e5l":{"se":"Upp till 3 ja/nej-fr\u00e5gor","dk":"Op til 3 ja/nej-sp\u00f8rgsm\u00e5l","en":"Up to 3 yes/no questions"},' +
  '"Inntil 6 ja/nei-sp\u00f8rsm\u00e5l":{"se":"Upp till 6 ja/nej-fr\u00e5gor","dk":"Op til 6 ja/nej-sp\u00f8rgsm\u00e5l","en":"Up to 6 yes/no questions"},' +
  '"Inntil 10 ja/nei-sp\u00f8rsm\u00e5l":{"se":"Upp till 10 ja/nej-fr\u00e5gor","dk":"Op til 10 ja/nej-sp\u00f8rgsm\u00e5l","en":"Up to 10 yes/no questions"},' +
  '"Lenke til eget s\u00f8knadsskjema f\u00f8lger med Synlig og Maks. Ja/nei-sp\u00f8rsm\u00e5l: Basis inntil 3, Synlig inntil 6, Maks inntil 10.":{"se":"L\u00e4nk till eget ans\u00f6kningsformul\u00e4r ing\u00e5r i Synlig och Max. Ja/nej-fr\u00e5gor: Bas upp till 3, Synlig upp till 6, Max upp till 10.","dk":"Link til eget ans\u00f8gningsskema f\u00f8lger med Synlig og Maks. Ja/nej-sp\u00f8rgsm\u00e5l: Basis op til 3, Synlig op til 6, Maks op til 10.","en":"A link to your own application form comes with Visible and Max. Yes/no questions: Basic up to 3, Visible up to 6, Max up to 10."},' +
  '"Lenke krever Synlig eller Maks":{"se":"L\u00e4nk kr\u00e4ver Synlig eller Maks","dk":"Link kr\u00e6ver Synlig eller Maks","en":"A link needs Visible or Max"},' +
  '"For mange sp\u00f8rsm\u00e5l for pakken":{"se":"F\u00f6r m\u00e5nga fr\u00e5gor f\u00f6r paketet","dk":"For mange sp\u00f8rgsm\u00e5l til pakken","en":"Too many questions for the package"}');
patch("recommended, not most chosen", '<u>${t("Mest valgt")}</u>', '<u>${t("Anbefalt")}</u>');
patch("link comes with Synlig and Maks: apply step",
  "${chips('apply',['Ekstern lenke','E-post','Telefon','SMS'],1)}",
  "${chips('apply',['Ekstern lenke','E-post','Telefon','SMS'],1)}<p class=\"hint\">${t(\"Lenke: med Synlig eller Maks\")}</p>");
// Yes/no questions per package (his words, 22.12.2026: "la basic sa poata pune 3 intrebari,
// de da si nu, la synlig sa puna 6 si la maks 10"; ORDER 1275).
patch("questions per package: question step",
  '${chips("pre",["Ja","Nei"])}',
  '${chips("pre",["Ja","Nei"])}<p class="hint">${t("Basis: inntil 3 sp\u00f8rsm\u00e5l. Synlig: inntil 6. Maks: inntil 10.")}</p>');
patch("questions per package: package lines",
  '"Dere ser resultatene i Min side"],synlig:["Alt i Basis",',
  '"Dere ser resultatene i Min side","Inntil 3 ja/nei-sp\u00f8rsm\u00e5l"],synlig:["Alt i Basis",');
patch("questions per package: package lines synlig", '"Flere ser annonsen i den viktigste uken"]', '"Flere ser annonsen i den viktigste uken","Inntil 6 ja/nei-sp\u00f8rsm\u00e5l"]');
patch("questions per package: package lines maks", '"Vi varsler kandidater som passer til jobben"]', '"Vi varsler kandidater som passer til jobben","Inntil 10 ja/nei-sp\u00f8rsm\u00e5l"]');
patch("package rules under the packages",
  '${S.pk==="rek"?"":`<label>${t("Hvor lenge?")}</label>',
  '${S.pk==="rek"?"":`<p class="hint">${t("Lenke til eget s\u00f8knadsskjema f\u00f8lger med Synlig og Maks. Ja/nei-sp\u00f8rsm\u00e5l: Basis inntil 3, Synlig inntil 6, Maks inntil 10.")}</p><label>${t("Hvor lenge?")}</label>');
patch("package rules checked",
  "if(i===19){need(!S.pk,'Pakke','');need(S.pk!=='rek'&&!S.days,'Hvor lenge?','')}",
  "if(i===19){need(!S.pk,'Pakke','');need(S.pk!=='rek'&&!S.days,'Hvor lenge?','');need(S.pk==='basis'&&(S.apply||[]).includes('Ekstern lenke'),'Lenke krever Synlig eller Maks','');need(S.pk&&S.pk!=='rek'&&S.pre==='Ja'&&(S.qs||[]).length>({basis:3,synlig:6,maks:10}[S.pk]||10),'For mange sp\u00f8rsm\u00e5l for pakken','')}");

patch("keeper", "</body>", `<script>\n${KEEPER}</script>\n</body>`);

// Since ORDER 1275 the form itself is the new look (scripts/build-annonse-form-v4.mjs writes
// OUT); this build still checks its patches and writes the panel and form-data.json.
void OUT;
void html;
