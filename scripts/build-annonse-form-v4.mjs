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
// Since the switch (increment 7) this page is the advert form: it is written to
// public/annonse-form/index.html, which /annonse/skriv frames. Its lists and pictures
// stay in public/annonse-form/ny/. The form of 18 December 2026
// (scripts/build-annonse-form.mjs) still builds the firm's panel and form-data.json.
//
// Run: node scripts/build-annonse-form-v4.mjs
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DIR = join(ROOT, "docs", "mockups", "annonse-form-2026-12-22");
const OUT_DIR = join(ROOT, "public", "annonse-form", "ny");
const OUT = join(ROOT, "public", "annonse-form", "index.html");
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
.rail button[aria-disabled=true]{color:var(--t3);cursor:not-allowed}
.stage:not(.phone) .grid{align-items:stretch}
.stage:not(.phone) .grid>.rail,.stage:not(.phone) .grid>.pv{height:auto;min-height:600px}
.stage:not(.phone) .grid>.q{height:auto;min-height:600px;max-height:max(600px,calc(100dvh - 148px))}
.stage:not(.phone) .grid.pkwide{padding-bottom:12px}
.stage:not(.phone) .grid.pkwide>.q{max-height:none}
@media(max-height:860px){.stage:not(.phone) .grid.pkwide .qb{padding-top:16px;padding-bottom:12px}}
.stage:not(.phone) .grid.pkwide .qb{overflow:visible;padding-bottom:clamp(12px,calc(100dvh - 840px),24px)}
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
  "show();window.__v4keeper&&window.__v4keeper();window.__v4aiApi=window.__v4ai&&window.__v4ai();draw();fetch('/annonse-form/ny/lists.json').then(r=>r.ok?r.json():null).then(d=>{if(!d)return;d.pl=d.pl.map(s=>{const a=s.split('|');return [a[0],a[1],+a[2]||0]});window.__amL=d;live()}).catch(()=>{}).finally(()=>fromLink());",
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
    "const FERR={wrong_code:'Koden er feil eller utløpt.',cooldown:'Vent et minutt før du ber om en ny kode.',limit:'For mange forsøk. Prøv igjen senere.',not_open:'Registreringen for arbeidsgivere åpner snart.',taken:'Firmaet er allerede registrert. Logg inn med e-posten som eier kontoen.',closed:'Firmaet er slettet eller under avvikling i registeret.',missing:'Vi fant ikke firmaet i registeret.',register_down:'Registeret svarer ikke akkurat nå. Prøv igjen om litt.',country:'Foreløpig kan bare norske firmaer registreres.',mail:'Vi kunne ikke sende koden. Prøv igjen.',invalid:'Sjekk feltene og prøv igjen.',private_email:'Bruk firmaets egen e-post, ikke en privat adresse som Gmail eller Outlook.',unknown_key:'Fingeravtrykket er ikke koblet til en konto her. Logg inn med koden.',refused:'Det gikk ikke. Prøv igjen, eller logg inn med koden.',expired:'Det tok for lang tid. Prøv igjen.',resent:'Vi har sendt en ny kode.',signed_out:'Logg inn på nytt for å sende annonsen.',already_sent:'Annonsen er allerede sendt.',recruit_pending:'Forespørselen er lagret. Vi kunne ikke bekrefte at rekrutteringsteamet har mottatt den. Trykk på send igjen.',price_changed:'Prisen er endret. Se den nye prisen og send igjen.',visible_passed:'Datoen for «Synlig fra» har passert. Velg en ny dato.',picture:'Et bilde kan ikke brukes. Bruk JPG, PNG eller WebP under 2 MB.',firm_blocked:'Firmaet kan ikke publisere nå. Kontakt oss.',not_found:'Vi fant ikke annonsen. Last inn siden på nytt.',too_long:'Annonsen eller bildene er for store.',consent:'Kryss av for å sende.',link_needs_synlig:'Lenke krever Synlig eller Maks.',too_many_questions:'For mange spørsmål for pakken. Basis: inntil 3 spørsmål. Synlig: inntil 6. Maks: inntil 10.',not_admin:'Bare en administrator i firmaet kan kjøpe en pakke.',unavailable:'Det gikk ikke akkurat nå. Prøv igjen om litt.'};" +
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

// Increment 5: package and send. Live prices (/api/annonse/priser) replace the mockup's
// copy of 22.12; the yes/no questions are written by the firm, up to 10, and the package
// carries 3 (Basis), 6 (Synlig) or 10 (Maks); logo and picture are uploaded (JPG, PNG or
// WebP, as the send route takes them); "Send annonsen" sends through /api/annonse/send
// (a bundle of 5 or 10 is bought first through /api/annonse/pakke and the advert goes as
// Synlig, 30 days, which the bundle pays when we approve it); the Sendt screen shows the
// real number and time.
patch(
  "question editor",
  "${S.pre==='Ja'?`<div class=\"qs\"><div class=\"q1\"><input type=\"text\" value=\"Har du fagbrev som tømrer?\"><label><input type=\"checkbox\" checked> Må</label></div><div class=\"q1\"><input type=\"text\" placeholder=\"Nytt spørsmål\"><label><input type=\"checkbox\"> Må</label></div></div>`:''}",
  "${S.pre==='Ja'?qEditor():''}",
);
patch(
  "question helpers",
  "const firmOk=()=>!!S.logged;",
  "const firmOk=()=>!!S.logged;const QCAP={basis:3,synlig:6,maks:10};const qCap=()=>QCAP[BUND[S.pk]?'synlig':S.pk]||10;const qList=()=>(Array.isArray(S.qs)?S.qs:[]).filter(q=>q&&q.k);const qOver=()=>S.pre==='Ja'&&qList().length>qCap();" +
    "const QT=k=>{const [a,v]=String(k).split(/:(.*)/);if(a==='own')return v;if(a==='req'){if(v==='Rett til å jobbe i Norge')return 'Har du rett til å jobbe i '+(S.cty||'Norge')+'?';if(v==='Fagbrev')return 'Har du fagbrev?';if(v==='2 års erfaring')return 'Har du minst 2 års erfaring i yrket?';return 'Oppfyller du kravet: '+v+'?'}if(a==='lang')return 'Snakker du '+v.toLowerCase()+'?';if(a==='lic')return 'Har du førerkort '+v+'?';if(a==='cert')return 'Har du kurs eller sertifikat for '+v.toLowerCase()+'?';return k};" +
    "const qSugg=()=>{const o=[];S.req.filter(x=>x!=='Annet').forEach(x=>o.push('req:'+x));S.slang.filter(x=>x!=='Annet').forEach(x=>o.push('lang:'+x));S.lic.forEach(x=>o.push('lic:'+x));S.cert.filter(x=>x!=='Annet').forEach(x=>o.push('cert:'+x));return o.filter(k=>!qList().some(q=>q.k===k))};" +
    "const qEditor=()=>{const qs=qList();const sg=qs.length<10?qSugg():[];return `<div class=\"qs\">${qs.map((q,n)=>`<div class=\"q1\" style=\"grid-template-columns:1fr auto auto\"><input type=\"text\" data-qi=\"${n}\" value=\"${esc(QT(q.k))}\" aria-label=\"Spørsmål ${n+1}\"><label><input type=\"checkbox\" data-qm=\"${n}\" ${q.must?'checked':''}> Må</label><button class=\"x\" data-qx=\"${n}\" aria-label=\"Fjern\">&times;</button></div>`).join('')}${qs.length<10?`<div class=\"q1\"><input type=\"text\" id=\"i-qnew\" data-qnew=\"1\" placeholder=\"Nytt spørsmål\" enterkeyhint=\"done\"><label><input type=\"checkbox\" data-qmnew=\"1\" ${S.qmNew?'checked':''}> Må</label></div>`:''}</div>${sg.length?`<div class=\"chips adds\">${sg.map(k=>`<button class=\"chip\" data-qadd=\"${esc(k)}\">+ ${esc(QT(k))}</button>`).join('')}</div>`:''}${qOver()?`<p class=\"nf\">For mange spørsmål for pakken. Basis: inntil 3 spørsmål. Synlig: inntil 6. Maks: inntil 10.</p>`:''}`};",
);
patch(
  "too many questions for the package",
  "need:()=>!S.pk?'Pakke':(S.pk==='basis'&&S.apply.includes('Ekstern lenke'))?'Lenke krever Synlig eller Maks':false},",
  "need:()=>!S.pk?'Pakke':(S.pk==='basis'&&S.apply.includes('Ekstern lenke'))?'Lenke krever Synlig eller Maks':qOver()?'For mange spørsmål for pakken':false},",
);
patch(
  "send checks the questions",
  "if(!S.pk)left.push(['Pakke','Velg hvor synlig annonsen skal være.','Velg pakke','Pakke']);",
  "if(!S.pk)left.push(['Pakke','Velg hvor synlig annonsen skal være.','Velg pakke','Pakke']);if(qOver())left.push(['Spørsmål først','For mange spørsmål for pakken. Basis: inntil 3 spørsmål. Synlig: inntil 6. Maks: inntil 10.','Endre','Spørsmål først']);",
);
patch(
  "send needs",
  "need:()=>!firmOk()?'Firmaet':!S.pk?'Pakke':",
  "need:()=>!firmOk()?'Firmaet':!S.pk?'Pakke':qOver()?'Spørsmål først':",
);
patch("send errors", "<p class=\"hint\">Vi kontrollerer annonsen før den publiseres.</p>", "<p class=\"hint\">Vi kontrollerer annonsen før den publiseres.</p>${ferr()}");
patch(
  "uploads",
  "<div class=\"ups\"><button class=\"up${S.logo?' done':''}\" data-up=\"logo\"><b>${S.logo?'&#10003; Logo lastet opp':'Last opp logo'}</b><span>PNG eller SVG</span></button><button class=\"up wide${S.img?' done':''}\" data-up=\"img\"><b>${S.img?'&#10003; Bilde lastet opp':'Last opp bilde til annonsen'}</b><span>JPG eller PNG, liggende</span></button></div>",
  "<div class=\"ups\"><button class=\"up${S.logo?' done':''}\" data-up=\"logo\"><b>${S.logo?'&#10003; Logo lastet opp':'Last opp logo'}</b><span>PNG, JPG eller WebP</span></button><button class=\"up wide${S.img?' done':''}\" data-up=\"img\"><b>${S.img?'&#10003; Bilde lastet opp':'Last opp bilde til annonsen'}</b><span>JPG eller PNG, liggende</span></button></div>${S.upErr?'<p class=\"nf\" role=\"alert\">Et bilde kan ikke brukes. Bruk JPG, PNG eller WebP under 2 MB.</p>':''}${S.logo||S.img?'<p class=\"hint\"><a href=\"#\" data-upx=\"1\">Fjern bildene</a></p>':''}",
);
patch("upload opens the file picker", "if(t.dataset.up){S[t.dataset.up]=1;draw();return}", "if(t.dataset.up){if(window.__v4keep)window.__v4keep.upload(t.dataset.up);return}if(t.dataset.upx){e.preventDefault();S.logo=S.img=0;S.logoData=S.photoData='';draw();return}");
patch(
  "card: the uploaded picture and logo",
  "<div class=\"ph ${S.img?'img':'empty'}\" style=\"flex:1\"></div>${S.img?'':'<span class=\"phl\">Eksempelbilde</span>'}${S.logo?'<span class=\"lg\">EB</span>':''}",
  "<div class=\"ph ${S.img?'img':'empty'}\" style=\"flex:1${S.photoData?';background-image:url('+S.photoData+')':''}\"></div>${S.img?'':'<span class=\"phl\">Eksempelbilde</span>'}${S.logo&&S.logoData?'<span class=\"lg\" style=\"background:#fff center/contain no-repeat url('+S.logoData+')\"></span>':''}",
);
patch("send through our server", "if(t.id==='next'){if(t.getAttribute('aria-disabled')==='true'){tried=1;draw();jumpMissing();return}", "if(t.id==='next'){if(t.getAttribute('aria-disabled')==='true'){tried=1;draw();jumpMissing();return}if(GR[i]&&GR[i].t==='Sjekk og send'&&window.__v4keep){window.__v4keep.send();return}");
patch("sent: the real time", "<span>22.12.2026 kl. 13:41</span>", "<span>${esc(S.sentAt||'')}</span>");
patch("sent: the real number", "<p class=\"idl\">Annonse-ID <b>AM-104822</b></p><div class=\"btns\" style=\"justify-content:flex-start\"><button class=\"b\">Se annonsen</button></div>", "<p class=\"idl\">Annonse-ID <b>${esc(S.sentNo||'')}</b></p><div class=\"btns\" style=\"justify-content:flex-start\"><button class=\"b\" data-seead=\"1\">Se annonsen</button></div><p class=\"hint\"><a href=\"/annonse/min-side\" target=\"_top\">Mine annonser ›</a></p>");
patch(
  "live prices",
  "window.__v4={live:()=>live(),",
  "window.__v4={prices:(p,d)=>{if(p&&typeof p==='object')for(const k of Object.keys(p))PR[k]=p[k];if(d&&typeof d==='object'){for(const k of Object.keys(TIER))delete TIER[k];Object.assign(TIER,d)}draw()},price:()=>{const k=BUND[S.pk]?'synlig':S.pk;const d=BUND[S.pk]?30:S.ddays;return PR[tier()]&&PR[tier()][k]?PR[tier()][k][d]:0},bundle:()=>BUND[S.pk]?{size:BUND[S.pk][0],price:pkPrice(S.pk)}:null,dept:()=>S.dept||'Bygg og anlegg',sent:()=>{i=GR.length-1;draw()},live:()=>live(),",
);

// Increment 6: the assistant window (scripts/annonse-form-v4-ai.js). The link and "Lim inn"
// go through the live parser; a signed-in firm sees its assistant's connection steps (the
// mockup's own HOW texts), the address and "Tilkoblet" from our server; the mockup's
// pretend "Sjekk tilkoblingen" asks our server instead.
patch("drafts through the live parser", "function parseDraft(txt){", "function parseDraft(txt){if(window.__v4parse)return window.__v4parse(txt);");
patch(
  "the link on the address bar of the page",
  "function fromLink(){const h=location.hash||'';const m=h.match(/^#utkast=([\\s\\S]*)$/);if(!m)return;let t=m[1]",
  "function fromLink(){let h='';try{h=top.location.hash||''}catch(_){h=location.hash||''}const m=h.match(/(?:^#|&)utkast=([\\s\\S]*)$/);if(!m)return;let t=window.__draftParse?encodeURIComponent(window.__draftParse.decodeDraftHash(h)):m[1]",
);
patch("the link is cleared on the page", "try{history.replaceState(null,'',location.pathname+location.search)}catch(_){}", "try{top.history.replaceState(null,'',top.location.pathname+top.location.search)}catch(_){try{history.replaceState(null,'',location.pathname+location.search)}catch(_){}}");
patch("connection checked by our server", "if(a==='chk'){S.conn=Object.assign({},S.conn,{[S.aiWho]:1});draw();return}", "if(a==='chk'){if(window.__v4aiApi)window.__v4aiApi.check();return}");
patch(
  "connection steps in the how-to",
  " <details ${S.xm?'open':''} data-x=\"xm\">",
  " ${S.aiWho&&S.aiWho!=='Annen assistent'?(S.logged?conHow():'<p class=\"hint\"><a href=\"#\" data-ai=\"v4login\">Logg inn for å koble til assistenten</a></p>'):''}<details ${S.xm?'open':''} data-x=\"xm\">",
);
patch(
  "connection how-to",
  "const AIK={'Claude':'claude',",
  "const conHow=()=>{const on=(S.conn||{})[S.aiWho];const st=HOW[S.aiWho]||HOW._;return `<div class=\"howto\"><div class=\"lab\">Koble til ArbeidMatch</div>${on?`<p class=\"cst ok\"><i aria-hidden=\"true\"></i><span><b>${esc(S.aiWho)}</b> <span>er koblet til ArbeidMatch.</span></span></p>`:`<ol>${st.slice(0,3).map(x=>`<li>${esc(x)}</li>`).join('')}</ol><div class=\"mcpu\"><span>Adressen til tilkoblingen</span><code>https://www.arbeidmatch.no/mcp</code><button class=\"b sm\" data-copy=\"1\">${S.copied?'Kopiert':'Kopier'}</button></div><p class=\"cst\"><i aria-hidden=\"true\"></i><span><b>${esc(S.aiWho)}</b> <span>er ikke koblet til ArbeidMatch ennå. Gjør steg 1 til 3, og trykk «Sjekk tilkoblingen».</span></span></p><button class=\"b sm\" data-ai=\"chk\">Sjekk tilkoblingen</button>`}</div>`};const AIK={'Claude':'claude',",
);
patch(
  "the message for a connected assistant",
  "<p>Vis utkastet. Når jeg godkjenner det, gi meg to ting:</p>",
  "${(S.conn||{})[S.aiWho]?'<p>Er ArbeidMatch-tilkoblingen koblet til, lagre utkastet med den når jeg godkjenner det, så vises det i skjemaet av seg selv. Gi meg likevel lenken og kodeblokken under.</p>':''}<p>Vis utkastet. Når jeg godkjenner det, gi meg to ting:</p>",
);
// Session 5: each assistant's own add-connector page and its real menu names, read from
// its help pages on 23.12.2026 (Claude: claude.ai/customize/connectors, "+ Add", "Add
// custom connector", "Continue", "Add"; ChatGPT: chatgpt.com/plugins, "+", "Add custom
// MCP server", Connection, "I understand and want to continue", "Create as a plugin").
// Copilot has no such page for a firm's own connection: it keeps the general steps.
for (const [from, to] of [
  ["Bare første gang: i Claude, åpne «Plugins» i menyen til venstre. Trykk den svarte knappen «Add» øverst til høyre og velg «Add custom connector». Ikke skriv adressen i søkefeltet.", "Bare første gang: trykk «Åpne tilkoblingene i Claude» under. Trykk «+ Add» og velg «Add custom connector»."],
  ["Lim inn adressen under i feltet «Server URL» (den er allerede kopiert). Navnet ArbeidMatch fylles inn av seg selv. Trykk «Add».", "Lim inn adressen under (den er allerede kopiert) og trykk «Continue». Navnet ArbeidMatch fylles inn av seg selv. Trykk «Add»."],
  ["Bare første gang: i ChatGPT, åpne Innstillinger → Apper og tilkoblinger → Avanserte innstillinger, og slå på utviklermodus (Developer mode).", "Bare første gang: trykk «Åpne tilkoblingene i ChatGPT» under. Trykk «+» og velg «Add custom MCP server»."],
  ["Trykk «Opprett» (Create). Lim inn adressen under i feltet for MCP-serveren (den er allerede kopiert), velg OAuth som innlogging og trykk «Opprett».", "Skriv ArbeidMatch som navn og lim inn adressen under i «Connection» (den er allerede kopiert). Velg OAuth, kryss av «I understand and want to continue» og trykk «Create as a plugin»."],
]) patch(`real steps: ${to.slice(0, 40)}`, JSON.stringify(from) + ",", JSON.stringify(to) + ","); // the HOW list, not the dictionary key
patch(
  "the add-connector page",
  "<ol>${st.slice(0,3).map(x=>`<li>${esc(x)}</li>`).join('')}</ol>",
  "<ol>${st.slice(0,3).map(x=>`<li>${esc(x)}</li>`).join('')}</ol>${ADDURL[S.aiWho]?`<p><a class=\"b sm\" href=\"${ADDURL[S.aiWho]}\" target=\"_blank\" rel=\"noopener\" data-copy=\"1\">${esc('Åpne tilkoblingene i '+S.aiWho)}</a></p>`:''}",
);
patch("add-connector addresses", "const conHow=()=>{", "const ADDURL={Claude:'https://claude.ai/customize/connectors',ChatGPT:'https://chatgpt.com/plugins'};const conHow=()=>{");
patch("hooks for the assistant", "window.__v4={prices:", "window.__v4={depOf:c=>depOf(c),fromLink:()=>fromLink(),toPakke:()=>{i=GR.findIndex(g=>g.t==='Pakke');S.pkOpen=1;S.pkStage=1;draw();$('frame').scrollTop=0},prices:");

patch("check all practical groups", "let i=0,tried=0;", `// Workplace and salary share the last practical screen.
const practicalEnd=GR.findIndex(g=>g.t==='Om jobben');
function practicalLimit(){
 for(let n=0;n<practicalEnd;n++)if(NEED(n))return n;
 return GR.length-1;
}
function syncRail(limit=practicalLimit()){
 for(const b of $('rail').querySelectorAll('[data-to]'))b.setAttribute('aria-disabled',String(Number(b.dataset.to)>limit));
}
let i=0,tried=0;`);
patch("check restored and imported adverts", "function draw(){const g=GR[i];", `function draw(){
 // Account linking can start before an advert. Check imported and restored drafts too.
 const limit=practicalLimit();
 const account=S.aiBack&&['Firmaet deres','Bekreft e-posten'].includes(GR[i].t);
 if(i>limit&&i<GR.length-1&&!account){
   i=limit;tried=1;S.pkOpen=0;
 }
 const g=GR[i];`);
patch("show unlocked steps", "const done=S.aiDone?", "syncRail(limit);const done=S.aiDone&&limit>=practicalEnd?");
patch("check sidebar navigation", "if(t.dataset.to){tried=0;i=Number(t.dataset.to);draw();return}", `if(t.dataset.to){
  const target=Number(t.dataset.to),limit=practicalLimit();
  tried=target>limit?1:0;
  i=Math.min(target,limit);
  draw();
  $('frame').scrollTop=0;
  if(tried)jumpMissing();
  return
 }`);
patch("refresh steps as the user types", "const live=()=>{const m=NEED(i);", "const live=()=>{syncRail();const m=NEED(i);");
patch("recheck required answers on next", "if(t.id==='next'){if(t.getAttribute('aria-disabled')==='true')", "if(t.id==='next'){if(NEED(i)||t.getAttribute('aria-disabled')==='true')");
patch("ignore blank salary", "!S.p0?'Lønn':(S.pay==='Lønnsspenn'&&!S.p1)", "!String(S.p0||'').trim()?'Lønn':(S.pay==='Lønnsspenn'&&!String(S.p1||'').trim())");
patch("focus the required practical field", "let target=null,box=null;const marks=", `const missing=window.__v4.missing();
 const field={'Land':'[data-k="cty"]','Stillingstittel':'#i-title','Yrke':'[data-occ]','Velg type':'[data-k="type"]','Heltid eller deltid?':'[data-k="ext"]','Dager':'[data-k="days"]','Tid på døgnet':'[data-k="tod"]','Oppstart':'[data-k="start"]','Dato for oppstart':'#i-startDate','Arbeidssted':'#i-place','Lønn':'#i-p0','Lønn til':'#i-p1'}[missing];
 let target=field?qb.querySelector(field):null,box=target&&(target.closest('.chips')||target);const marks=`);
patch("keep exact focus", "for(const mk of marks){", "for(const mk of marks){if(target)break;");
patch("expose practical field", "step:()=>i,at:n=>", "step:()=>i,missing:()=>i<practicalEnd?NEED(i):'',at:n=>");

// Increment 7: the strings the patches above added, in SE/DK/EN, through the mockup's own
// dictionary (scripts/annonse-form-v4-tr.json: exact text, or a part of a longer text).
{
  const tr = JSON.parse(readFileSync(join(ROOT, "scripts", "annonse-form-v4-tr.json"), "utf8"));
  const whole = {};
  const parts = {};
  for (const [k, v] of Object.entries(tr)) {
    if (k === "_parts") Object.assign(parts, v);
    else whole[k] = v;
  }
  patch(
    "more translations",
    "const PARTS=(t,L)=>{",
    `Object.assign(TR,${JSON.stringify(whole)});Object.assign(PARTSL,${JSON.stringify(parts)});for(const k of Object.keys(${JSON.stringify(parts)}))if(!PARTSK.includes(k))PARTSK.push(k);PARTSK.sort((a,b)=>b.length-a.length);window.__trHas=k=>!!TR[k];
const PARTS=(t,L)=>{`,
  );
}

// The live form's content keys, for drafts and sending (scripts/annonse-form-v4-map.mjs).
{
  const map = readFileSync(join(ROOT, "scripts", "annonse-form-v4-map.mjs"), "utf8").replace(/\r\n/g, "\n").replace(/^export /gm, "");
  const keeper = readFileSync(join(ROOT, "scripts", "annonse-form-v4-keeper.js"), "utf8").replace(/\r\n/g, "\n");
  const parser = `window.__draftParse=(()=>{\n${readFileSync(join(ROOT, "scripts", "annonse-form-draft.mjs"), "utf8").replace(/\r\n/g, "\n").replace(/^export /gm, "")}\nreturn { parseDraftBlock, decodeDraftHash };\n})();`;
  const ai = readFileSync(join(ROOT, "scripts", "annonse-form-v4-ai.js"), "utf8").replace(/\r\n/g, "\n");
  patch("content map", "</head>", `<script>\n{\n${map}\nwindow.__amMap = { toContent, fromContent };\n}\n</script>\n<script>\n${keeper}\n${parser}\n${ai}\n</script>\n</head>`);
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
writeFileSync(OUT, html);
console.log(`built public/annonse-form/index.html (${html.length} bytes)`);
