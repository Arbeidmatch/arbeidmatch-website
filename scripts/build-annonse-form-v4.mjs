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

// Increment 2: the real lists. Occupations (every ISCO code, found by title in the page's
// language, with the live form's ranking and its aliases), places with postcodes and up to
// six places per advert (Norway; elsewhere the firm writes the place), Stillingsprosent
// under Deltid, and a date field under "Velg dato" and "Fra en dato". The lists come from
// the live form's frozen page (docs/mockups/firm-advert-2026-12-18.html) into
// public/annonse-form/ny/lists.json, which the page loads once.
patch("state for the lists", "place:'',street:''", "place:'',places:[],postcode:'',street:'',pct:'',occCode:'',startDate:'',dueDate:'',fromDate:''");
patch(
  "date field style",
  "input[type=text],input[type=search],textarea{",
  "input[type=text],input[type=search],input[type=date],textarea{",
);
patch(
  "lists: helpers and occupations from the real list",
  "const sugg=()=>(S.title?",
  `const amL=()=>window.__amL;const LI=()=>({SE:2,DK:3,EN:4})[S.lang]||1;
const fmtD=d=>String(d||'').split('-').reverse().join('.');const today=new Date().toISOString().slice(0,10);
const dt=(k,t)=>\`<div class="f"><label for="i-\${k}">\${t}<span class="req" aria-label="må fylles inn">*</span></label><input type="date" id="i-\${k}" data-in="\${k}" value="\${esc(S[k])}" min="\${today}" style="max-width:240px"></div>\`;
const rankN=(name,q)=>{const n=name.toLowerCase();if(n===q)return -1;if(n.startsWith(q))return 0;if(n.split(/[\\s,/()-]+/).some(w=>w.startsWith(q)))return 1;return n.includes(q)?2:9};
const depOf=u=>{if(!u||u==='Annet')return '';if(u==='8342'||u.startsWith('931'))return 'Bygg og anlegg';if(u.startsWith('932'))return 'Industri og produksjon';if(u.startsWith('933'))return 'Transport og logistikk';return ({"51":"Hotell, restaurant og service","94":"Hotell, restaurant og service","53":"Helse og omsorg","61":"Landbruk, skog og fiske","62":"Landbruk, skog og fiske","92":"Landbruk, skog og fiske","71":"Bygg og anlegg","72":"Metall og mekanisk","73":"Håndverk","75":"Håndverk","74":"Elektro","81":"Industri og produksjon","82":"Industri og produksjon","83":"Transport og logistikk","91":"Renhold og avfall","96":"Renhold og avfall"})[u.slice(0,2)]||''};
const occHits=q=>{const d=amL();q=q.trim().toLowerCase();if(!d||!q)return [];const li=LI();const best={};d.alias.forEach(([n,s])=>{const r=rankN(s,q);if(r<9&&(best[n]===undefined||r+1<best[n]))best[n]=r+1});return d.roles.map((x,n)=>{const nm=x[li]||x[1];return [n,Math.min(rankN(nm,q),best[n]===undefined?9:best[n]),nm]}).filter(x=>x[1]<9).sort((a,b)=>a[1]-b[1]||a[2].length-b[2].length||a[2].localeCompare(b[2])).slice(0,4)};
const occBtn=(nm,code)=>{const d=amL();const on=S.occ===nm&&S.occCode===code;const dep=depOf(code);return \`<button data-occ="\${esc(nm)}" data-code="\${esc(code)}" data-dep="\${esc(dep)}"><b style="font-weight:\${on?600:400}">\${on?'&#10003; ':''}\${esc(nm)}</b><span>\${esc(dep||(code==='Annet'?'Annet':d&&d.groups[code.slice(0,2)])||'')}</span></button>\`};
const plFree=()=>!amL()||(S.cty&&S.cty!=='Norge');
const plHits=q=>{const d=amL();q=q.trim().toLowerCase();if(!q||plFree())return [];if(/^\\d+$/.test(q))return Object.keys(d.pcm).filter(c=>c.startsWith(q)).slice(0,6).map(c=>[c+' '+d.pl[d.pcm[c]][0],d.pl[d.pcm[c]][1]+' kommune',d.pcm[c],c]);const seen=new Set();return d.pl.map((p,n)=>[p,n]).filter(([p])=>rankN(p[0],q)<9).sort((a,b)=>rankN(a[0][0],q)-rankN(b[0][0],q)||b[0][2]-a[0][2]).filter(([p])=>!seen.has(p[0])&&seen.add(p[0])).slice(0,6).map(([p,n])=>[p[0],p[1]+' kommune',n,''])};
const plTxt=()=>(S.places.length?S.places:[S.place.trim()]).filter(Boolean).join(', ');
const plBox=()=>{const h=plHits(S.place);return (S.places.length?\`<div class="chips" style="--c:3;margin:0 0 12px">\${S.places.map((p,k)=>\`<button class="chip" data-plr="\${k}" aria-pressed="true" aria-label="Fjern \${esc(p)}">\${esc(p)} &times;</button>\`).join('')}</div>\`:'')+(h.length?\`<div class="sugg" style="margin:-8px 0 16px">\${h.map(x=>\`<button data-plp="\${x[2]}" data-pc="\${x[3]}"><b>\${esc(x[0])}</b><span>\${esc(x[1])}</span></button>\`).join('')}</div>\`:'')};
const sugg=()=>{if(!S.title)return '';const d=amL();const hits=occHits(S.title).map(([n,,nm])=>[nm,d.roles[n][0]]);if(S.occ&&!hits.some(h=>h[0]===S.occ&&h[1]===S.occCode))hits.unshift([S.occ,S.occCode||'Annet']);if(d&&!hits.length)hits.push([S.title.trim(),'Annet']);return \`<div class="lab">Velg yrket som passer best</div><p class="hint" style="margin:0 0 8px">Yrket bestemmer bransjen og prisen.</p><div class="sugg">\${hits.map(h=>occBtn(h[0],h[1])).join('')||'<button disabled><span>Ingen forslag ennå</span></button>'}</div>\`};
const suggMock=()=>(S.title?`,
);
patch(
  "Stillingsprosent under Deltid",
  "${chips('ext',['Heltid','Deltid'])}",
  "${chips('ext',['Heltid','Deltid'])}${S.ext==='Deltid'?inp('pct','For eksempel 60 %','Stillingsprosent',2,'inputmode=\"numeric\"'):''}",
);
patch(
  "start date",
  "${chips('start',['Snarest','Om 2 uker','Neste måned','Etter avtale','Velg dato'])}",
  "${chips('start',['Snarest','Om 2 uker','Neste måned','Etter avtale','Velg dato'])}${S.start==='Velg dato'?dt('startDate','Dato for oppstart'):''}",
);
patch("start date needed", "need:()=>!S.start&&'Oppstart'", "need:()=>!S.start?'Oppstart':S.start==='Velg dato'&&!S.startDate&&'Dato for oppstart'");
patch(
  "places from the real list",
  "${inp('place','Postnummer eller sted','Arbeidssted',1)}${inp('street','Gate og nummer','Gateadresse',2)}<button class=\"b sm\">Legg til et sted til</button>`,need:()=>!S.place.trim()&&'Arbeidssted'}",
  "${inp('place','Postnummer eller sted',S.places.length>1?'Arbeidssteder':'Arbeidssted',1,'autocomplete=\"off\"')}<div id=\"plsg\">${plBox()}</div>${inp('street','Gate og nummer','Gateadresse',2)}<button class=\"b sm\" data-pla=\"1\">Legg til et sted til</button>`,need:()=>!(S.places.length||plFree()&&S.place.trim())&&'Arbeidssted'}",
);
patch(
  "deadline date",
  "${chips('due',['Snarest','2 uker','4 uker','Velg dato'])}",
  "${chips('due',['Snarest','2 uker','4 uker','Velg dato'])}${S.due==='Velg dato'?dt('dueDate','Siste dag'):''}",
);
patch("deadline date needed", "!S.due&&'Siste dag'", "(!S.due||S.due==='Velg dato'&&!S.dueDate)&&'Siste dag'");
patch(
  "visible-from date",
  "${chips('from',['Så snart den er godkjent','Fra en dato'])}",
  "${chips('from',['Så snart den er godkjent','Fra en dato'])}${S.from==='Fra en dato'?dt('fromDate','Dato'):''}",
);
patch("visible-from date left", "if(!S.from)left.push", "if(!S.from||S.from==='Fra en dato'&&!S.fromDate)left.push");
patch("visible-from date needed", "!S.pk?'Pakke':!S.from?'Synlig fra'", "!S.pk?'Pakke':(!S.from||S.from==='Fra en dato'&&!S.fromDate)?'Synlig fra'");
patch("visible-from change", "if(t.dataset.goto){e.preventDefault();go(t.dataset.goto);return}", "if(t.dataset.goto){e.preventDefault();if(t.dataset.goto==='Sjekk og send'){S.from='';S.fromDate=''}go(t.dataset.goto);return}");
patch("summary: places", "['Sted',[S.place,S.street]", "['Sted',[plTxt(),S.street]");
patch("summary: start date", "['Oppstart',S.start]", "['Oppstart',S.start==='Velg dato'&&S.startDate?fmtD(S.startDate):S.start]");
patch("summary: deadline date", "['Siste dag for å søke',S.due]", "['Siste dag for å søke',S.due==='Velg dato'&&S.dueDate?fmtD(S.dueDate):S.due]");
patch("summary: visible-from date", "['Synlig fra',S.from]", "['Synlig fra',S.from==='Fra en dato'&&S.fromDate?fmtD(S.fromDate):S.from]");
patch("summary: Stillingsprosent", "['Ansettelse',[S.type,S.ext,", "['Ansettelse',[S.type,S.ext==='Deltid'&&S.pct?'Deltid '+S.pct.replace(/\\s*%?$/,'')+' %':S.ext,");
patch("card: places", "esc(S.place||'Sted')", "esc(plTxt()||'Sted')");
patch(
  "occupation and place clicks",
  "if(t.dataset.occ){S.occ=t.dataset.occ;S.dept=t.dataset.dep;live();return}",
  "if(t.dataset.occ){S.occ=t.dataset.occ;S.occCode=t.dataset.code||'';S.dept=t.dataset.dep||'';live();return}" +
    "if(t.dataset.plp){const p=amL().pl[+t.dataset.plp][0];if(!S.places.includes(p)&&S.places.length<6)S.places.push(p);if(t.dataset.pc&&!S.postcode)S.postcode=t.dataset.pc;S.place='';draw();setTimeout(()=>{const x=$('i-place');if(x)x.focus()},0);return}" +
    "if(t.dataset.plr){S.places.splice(+t.dataset.plr,1);if(!S.places.length)S.postcode='';draw();return}" +
    "if(t.dataset.pla){const q=S.place.trim();if(q){let p='';if(plFree())p=q;else{const h=plHits(q);if(h.length)p=amL().pl[h[0][2]][0]}if(p&&!S.places.includes(p)&&S.places.length<6)S.places.push(p);if(p)S.place=''}draw();setTimeout(()=>{const x=$('i-place');if(x)x.focus()},0);return}",
);
patch("place hits while typing", "const g=$('sg');if(g)g.innerHTML=sugg();", "const g=$('sg');if(g)g.innerHTML=sugg();const pg=$('plsg');if(pg)pg.innerHTML=plBox();");
patch(
  "load the lists",
  "show();draw();fromLink();",
  "show();window.__v4keeper&&window.__v4keeper();draw();fromLink();fetch('/annonse-form/ny/lists.json').then(r=>r.ok?r.json():null).then(d=>{if(!d)return;d.pl=d.pl.map(s=>{const a=s.split('|');return [a[0],a[1],+a[2]||0]});window.__amL=d;live()}).catch(()=>{});",
);

// Increment 3: the answers are kept in this browser and as a server draft, ?kopi= and the
// request wizard's query (scripts/annonse-form-v4-keeper.js, run before the first drawing).
patch("hooks for the keeper", "window.__v4={pak:", "window.__v4={step:()=>i,at:n=>{i=n},pak:");
patch("no invented save time", '<span class="sv">Utkast lagret 12:41</span>', '<span class="sv"></span>');

// Increment 4: the firm signs in or registers with the 6-digit code (the keeper talks to
// /api/annonse/kode, logg-inn, registrer, firma-sok and passkey). The mockup's invented
// firm (Eksempel Bygg AS, an e-mail with "eksempel" counts as an account) is gone: the
// register hits, the signed-in firm and the server's answers take its place.
patch(
  "firm from the register",
  "const reg=()=>(S.org.length>2?`<div class=\"regbox\"><b>Eksempel Bygg AS</b><span>Org.nr 999 999 999 · Ålesund · fra Enhetsregisteret</span></div>`:'');",
  "const orgNr=n=>String(n||'').replace(/(\\d{3})(?=\\d)/g,'$1 ');const orgName=()=>S.orgSel?S.orgSel[0]:'';" +
    "const reg=()=>S.orgSel?`<div class=\"regbox\"><b>${esc(S.orgSel[0])}</b><span>Org.nr ${esc(orgNr(S.orgSel[1]))}${S.orgSel[2]?' · '+esc(S.orgSel[2]):''} · fra Enhetsregisteret</span></div>`:(S.orgHits&&S.orgHits.length&&S.org.trim().length>1?`<div class=\"sugg\">${S.orgHits.map((h,n)=>`<button data-orgp=\"${n}\"><b>${esc(h[0])}</b><span>Org.nr ${esc(orgNr(h[1]))}</span></button>`).join('')}</div>`:'');" +
    "const FERR={wrong_code:'Koden er feil eller utløpt.',cooldown:'Vent et minutt før du ber om en ny kode.',limit:'For mange forsøk. Prøv igjen senere.',not_open:'Registreringen for arbeidsgivere åpner snart.',taken:'Firmaet er allerede registrert. Logg inn med e-posten som eier kontoen.',closed:'Firmaet er slettet eller under avvikling i registeret.',missing:'Vi fant ikke firmaet i registeret.',register_down:'Registeret svarer ikke akkurat nå. Prøv igjen om litt.',country:'Foreløpig kan bare norske firmaer registreres.',mail:'Vi kunne ikke sende koden. Prøv igjen.',invalid:'Sjekk feltene og prøv igjen.',private_email:'Bruk firmaets egen e-post, ikke en privat adresse som Gmail eller Outlook.',unknown_key:'Fingeravtrykket er ikke koblet til en konto her. Logg inn med koden.',refused:'Det gikk ikke. Prøv igjen, eller logg inn med koden.',expired:'Det tok for lang tid. Prøv igjen.',resent:'Vi har sendt en ny kode.'};" +
    "const ferr=()=>S.ferr?`<p class=\"nf\" role=\"alert\">${esc(FERR[S.ferr]||'Noe gikk galt. Prøv igjen.')}</p>`:'';",
);
patch("signed in is the firm", "const firmOk=()=>S.acc==='login'||(S.org&&S.cname&&S.cphone&&S.cmail);", "const firmOk=()=>!!S.logged;");
patch(
  "the signed-in firm",
  "h:()=>`<h2>${S.acc==='new'?'Registrer firmaet':'Logg inn'}</h2>",
  "h:()=>S.logged?`<h2>Firmaet</h2><div class=\"regbox\" style=\"margin-bottom:16px\"><b>${esc(orgName())}</b><span>${S.orgSel&&S.orgSel[1]?'Org.nr '+esc(orgNr(S.orgSel[1])):''}${S.orgSel&&S.orgSel[2]?' · '+esc(S.orgSel[2]):''}</span></div><dl class=\"sum\">${[['Kontaktperson',S.cname],['Telefon',S.cphone],['E-post',S.cmail]].map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`:`<h2>${S.acc==='new'?'Registrer firmaet':'Logg inn'}</h2>",
);
patch(
  "sign-in errors and fingerprint",
  "<p class=\"hint\">Ingen passord.</p>",
  "${ferr()}<p class=\"hint\">Ingen passord.</p>${window.PublicKeyCredential?'<p class=\"hint\"><a href=\"#\" data-pklogin=\"1\">Logg inn med fingeravtrykk</a></p>':''}",
);
patch(
  "invoice to the firm from the register",
  "${S.org?'Eksempel Bygg AS, adressen hentes fra registeret':'Adressen hentes fra registeret'}",
  "${S.orgSel?esc(S.orgSel[0]+(S.orgSel[2]?', '+S.orgSel[2]:'')):'Adressen hentes fra registeret'}",
);
patch(
  "invoice reference and registration errors",
  "Fakturaen sendes til e-posten over.'}</p></div>`}`,",
  "Fakturaen sendes til e-posten over.'}</p></div>${inp('invRef','For eksempel prosjektnummer','Referanse på fakturaen',2)}${ferr()}`}`,",
);
patch(
  "firm step needs",
  "need:()=>isPriv(S.cmail)?'Firmaets egen e-post':S.free?false:S.acc!=='new'?(!S.cmail&&'E-post'):(!S.org?'Firma i registeret'",
  "need:()=>S.logged?false:isPriv(S.cmail)?'Firmaets egen e-post':S.free&&!S.cmail&&S.acc!=='new'?false:S.acc!=='new'?(!S.cmail&&'E-post'):(!S.orgSel?'Firma i registeret'",
);
patch("account created only by the server", "h:()=>S.code.length===6?", "h:()=>S.regOk?");
patch("passkey offer", "<button class=\"b\">Ikke nå</button><button class=\"b nv\">Slå på</button>", "<button class=\"b\" data-pkno=\"1\">Ikke nå</button><button class=\"b nv\" data-pkon=\"1\">Slå på</button>");
patch("code errors", "placeholder=\"000000\" class=\"code\"></div>", "placeholder=\"000000\" class=\"code\" autocomplete=\"one-time-code\"></div>${ferr()}");
patch("send the code again", "<a href=\"#\">Send på nytt</a>", "<a href=\"#\" data-resend=\"1\">Send på nytt</a>");
patch("code needed", "need:()=>!S.free&&S.code.length<6&&'Koden'", "need:()=>!S.logged&&'Koden'");
patch("card: firm", "${S.org?'<span>Eksempel Bygg AS</span>':''}", "${S.orgSel?'<span>'+esc(S.orgSel[0])+'</span>':''}");
patch("summary: firm", "['Firma',S.org?'Eksempel Bygg AS':'']", "['Firma',orgName()]");
patch("summary: invoice", "['Fakturamottaker',S.org?'Eksempel Bygg AS, '+S.inv:'']", "['Fakturamottaker',S.orgSel?orgName()+', '+S.inv:'']");
patch(
  "a signed-in firm skips the code",
  "if(GR[i]&&GR[i].t==='Firmaet deres'&&S.free&&!S.cmail){",
  "if(GR[i]&&GR[i].t==='Firmaet deres'&&(S.logged||S.free&&!S.cmail&&S.acc!=='new')){",
);
patch(
  "the code is sent by our server",
  "if(GR[i]&&GR[i].t==='Firmaet deres'&&S.acc!=='new'&&!/eksempel/i.test(S.cmail)){S.acc='new';S.nf=1;draw();$('frame').scrollTop=0;return}",
  "if(GR[i]&&GR[i].t==='Firmaet deres'&&window.__v4keep){window.__v4keep.firmNext();return}",
);
patch(
  "the code is checked by our server",
  "if(k==='code'&&S.code.length===6){if(S.aiBack&&!S.ai){S.aiBack=0;S.logged=1;S.ai=1;S.aiStep=1}draw()}",
  "if(k==='code'&&S.code.replace(/\\D/g,'').length===6&&window.__v4keep)window.__v4keep.code();",
);
patch("hooks for sign-in", "window.__v4={step:()=>i,", "window.__v4={live:()=>live(),gi:t=>GR.findIndex(g=>g.t===t),step:()=>i,");

// The live form's content keys, for drafts and sending (scripts/annonse-form-v4-map.mjs).
{
  const map = readFileSync(join(ROOT, "scripts", "annonse-form-v4-map.mjs"), "utf8").replace(/\r\n/g, "\n").replace(/^export /gm, "");
  const keeper = readFileSync(join(ROOT, "scripts", "annonse-form-v4-keeper.js"), "utf8").replace(/\r\n/g, "\n");
  patch("content map", "</head>", `<script>\n{\n${map}\nwindow.__amMap = { toContent, fromContent };\n}\n</script>\n<script>\n${keeper}\n</script>\n</head>`);
}

for (const [from, to] of [
  ["url(img/tiler-live.webp)", "url(/annonse-form/ny/img/tiler-live.webp)"],
  ["url(img/plumbing-foreman.jpg)", "url(/annonse-form/ny/img/plumbing-foreman.jpg)"],
]) {
  const n = html.split(from).length - 1;
  if (n < 1) throw new Error(`patch "picture ${from}": not found`);
  html = html.split(from).join(to);
}

// The lists the page loads (increment 2), read out of the live form's frozen page so the
// two forms search the same occupations and places.
{
  const live = readFileSync(join(ROOT, "docs", "mockups", "firm-advert-2026-12-18.html"), "utf8");
  const literal = (name) => {
    const at = live.indexOf(`const ${name}=`);
    if (at < 0) throw new Error(`lists: ${name} not found`);
    const i = at + name.length + 7;
    const open = live[i];
    const close = open === "[" ? "]" : "}";
    let depth = 0;
    let quote = null;
    for (let j = i; j < live.length; j++) {
      const c = live[j];
      if (quote) {
        if (c === "\\") j++;
        else if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === open) depth++;
      else if (c === close && --depth === 0) return JSON.parse(live.slice(i, j + 1));
    }
    throw new Error(`lists: ${name} not closed`);
  };
  const data = JSON.parse(readFileSync(join(ROOT, "src", "lib", "annonse", "ai", "form-data.json"), "utf8"));
  const lists = { roles: literal("ROLE"), alias: literal("ALIAS"), pl: literal("PL"), pcm: data.postcodes, groups: data.groups };
  if (lists.roles.length < 2000 || lists.pl.length < 1000) throw new Error("lists: too short");
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, "lists.json"), JSON.stringify(lists));
}

mkdirSync(join(OUT_DIR, "img"), { recursive: true });
for (const f of ["tiler-live.webp", "plumbing-foreman.jpg"]) copyFileSync(join(DIR, "img", f), join(OUT_DIR, "img", f));
writeFileSync(join(OUT_DIR, "index.html"), html);
console.log(`built public/annonse-form/ny/index.html (${html.length} bytes)`);
