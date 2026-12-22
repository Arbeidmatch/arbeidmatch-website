// The draft an assistant wrote without the ArbeidMatch connection (ORDER 1275):
// a block between "=== ARBEIDMATCH ===" and "=== SLUTT ===" with Norwegian labels,
// arriving as https://www.arbeidmatch.no/annonse/skriv#utkast=<URL-encoded block>
// or pasted into the AI sheet ("Lim inn utkastet"). It is read in the browser
// only: the text never reaches our server before the firm sends the advert.
// Each label maps to the form's own keys (src/lib/annonse/ai/form.ts FIELDS);
// free text becomes a chip only where the meaning is clear, otherwise the field
// stays empty and the summary step shows it as missing.
//
// scripts/build-annonse-form.mjs inlines this file into the form (without the
// word "export"); src/lib/annonse/ai/draftBlock.test.ts tests it.

/** Labels the block may carry, in the four languages of the form, to the parser's own names. */
const LABELS = {
  land: ["land", "country", "landet"],
  title: ["stillingstittel", "tittel", "job title", "title", "titel", "befattning", "stillingsbetegnelse"],
  occupation: ["yrke", "occupation", "erhverv", "fag"],
  place: ["arbeidssted", "arbeidsstad", "arbetsplats", "arbejdssted", "workplace", "place", "location", "sted"],
  type: ["ansettelse", "ansettelsesform", "anställning", "ansættelse", "employment", "employment type"],
  extent: ["omfang", "omfattning", "extent", "hours", "working hours"],
  count: ["antall stillinger", "antal tjänster", "antal stillinger", "positions", "number of positions", "antall"],
  start: ["oppstart", "tillträde", "start", "starting date", "start date", "tiltrædelse"],
  pay: ["lønn", "lön", "løn", "salary", "pay", "wage"],
  headline: ["overskrift", "rubrik", "headline"],
  tasks: ["arbeidsoppgaver", "arbetsuppgifter", "arbejdsopgaver", "tasks", "duties"],
  who: ["hvem vi ser etter", "vem vi söker", "hvem vi søger", "who we are looking for", "profile"],
  offer: ["vi tilbyr", "vi erbjuder", "vi tilbyder", "we offer", "offer"],
  lang: ["språk", "arbeidsspråk", "sprog", "language", "languages"],
  req: ["krav", "requirements", "kvalifikasjoner"],
  lic: ["førerkort", "körkort", "kørekort", "driving licence", "driving license", "licence", "license"],
  certs: ["sertifikater", "certifikat", "certifikater", "certificates", "sertifikater og kurs"],
  about: ["om bedriften", "om företaget", "om virksomheden", "om firmaet", "about the company", "about us", "about"],
  apply: ["søknad", "ansökan", "ansøgning", "how to apply", "apply", "application"],
  deadline: ["søknadsfrist", "sista ansökningsdag", "ansøgningsfrist", "deadline", "application deadline"],
  questions: ["spørsmål", "frågor", "spørgsmål", "questions", "screening questions"],
};
const LABEL_OF = new Map();
for (const [k, list] of Object.entries(LABELS)) for (const l of list) LABEL_OF.set(l, k);

const low = (s) => String(s || "").toLowerCase();

/** The URL-encoded block of #utkast=, decoded as far as it can be (a damaged link still gives what it can). */
export function decodeDraftHash(hash) {
  let s = String(hash || "").replace(/^#/, "");
  const at = s.indexOf("utkast=");
  if (at < 0) return "";
  s = s.slice(at + 7);
  if (!/%20/.test(s) && /\+/.test(s)) s = s.replace(/\+/g, " ");
  try {
    return decodeURIComponent(s);
  } catch {
    return s.replace(/(%[0-9A-Fa-f]{2})+/g, (m) => {
      try {
        return decodeURIComponent(m);
      } catch {
        return " ";
      }
    });
  }
}

/** The labelled values of the block, a value running on until the next label. */
function fields(text) {
  let body = String(text || "").replace(/\r/g, "").replace(/```[a-z]*\n?/gi, "");
  const a = body.search(/===\s*ARBEIDMATCH\s*===/i);
  if (a >= 0) body = body.slice(a).replace(/===\s*ARBEIDMATCH\s*===/i, "");
  const z = body.search(/===\s*(SLUTT|SLUT|END)\s*===/i);
  if (z >= 0) body = body.slice(0, z);
  const out = {};
  let cur = null;
  for (const raw of body.split("\n")) {
    const line = raw.replace(/^\s*[*_]+|[*_]+\s*:/g, (m) => (m.includes(":") ? ":" : "")).trimEnd();
    const m = /^\s*([^:]{2,40}?)\s*:\s*(.*)$/.exec(line);
    const key = m ? LABEL_OF.get(low(m[1]).replace(/\*/g, "").trim()) : undefined;
    if (key) {
      cur = key;
      out[cur] = m[2].trim();
    } else if (cur) out[cur] = out[cur] ? `${out[cur]}\n${line.trim()}` : line.trim();
  }
  for (const k of Object.keys(out)) {
    out[k] = out[k].trim();
    if (!out[k] || (/^(-|ingen|none|n\/a|nei|no)$/i.test(out[k]) && k !== "questions")) delete out[k];
  }
  return out;
}

const has = (v, re) => re.test(low(v));

function oneType(raw) {
  // Only the words the value starts with: "Permanent, employed by ..." is clear, "depends on the project" is not.
  const v = low(raw).split(/[,.;(\n]/)[0].trim().split(/\s+/).slice(0, 2).join(" ");
  if (has(v, /\b(permanent|fast|tillsvidare|fastansat)/)) return "Fast stilling";
  if (has(v, /\b(vikariat|vikar|substitute|temporary cover)/)) return "Vikariat";
  if (has(v, /\b(engasjement|fixed[- ]term|tidsbegrens|midlertidig|temporary|visstid|tidsbegræns)/)) return "Engasjement";
  if (has(v, /\b(prosjekt|projekt|project)/)) return "Prosjekt";
  if (has(v, /\b(sesong|säsong|sæson|season)/)) return "Sesong";
  if (has(v, /\b(feriejobb|sommarjobb|summer job|holiday job)/)) return "Feriejobb";
  if (has(v, /\b(lærling|lärling|apprentice)/)) return "Lærling";
  if (has(v, /\btrainee\b/)) return "Trainee";
  return "";
}

function numbers(v) {
  return [...String(v).replace(/(\d)[\s .](?=\d{3}\b)/g, "$1").matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(",", ".")));
}

function date(v) {
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(v);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const d = /\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/.exec(v);
  return d ? `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}` : "";
}

/**
 * The form's answers from the block. `look` finds the trade and the places
 * through the form's own lists: { occupation(text) -> "7115" | "", place(text) -> "Trondheim" | "" }.
 */
export function parseDraftBlock(text, look = {}) {
  const f = fields(text);
  const a = {};
  let country = "";
  if (f.land) {
    if (has(f.land, /\b(norge|norway|noreg|norwegen)\b/)) country = "no";
    else if (has(f.land, /\b(sverige|sweden)\b/)) country = "se";
    else if (has(f.land, /\b(danmark|denmark)\b/)) country = "dk";
  }
  if (f.title) a.title = f.title.split("\n")[0].slice(0, 120);
  if (f.occupation && look.occupation) {
    const code = look.occupation(f.occupation.split(/[\n,(]/)[0].trim()) || (a.title ? look.occupation(a.title) : "");
    if (code) a.industry = [code];
  }
  if (f.place && look.place) {
    const places = [];
    for (const part of f.place.split(/[\n,;/]|\bog\b|\boch\b|\band\b/)) {
      const q = part.replace(/\b(area|området|omegn|region|regionen|kommune|centrum|sentrum|city)\b/gi, "").trim();
      const p = q ? look.place(q) : "";
      if (p && !places.includes(p)) places.push(p);
      if (places.length >= 6) break;
    }
    if (places.length) a.places = places;
  }
  if (f.type) {
    const t = oneType(f.type);
    if (t) a.type = t;
  }
  if (f.extent) {
    if (has(f.extent, /\b(full[- ]?time|heltid|fulltid|fuld tid|100 ?%)/)) a.extent = "Heltid";
    else if (has(f.extent, /\b(part[- ]?time|deltid)/)) {
      a.extent = "Deltid";
      const pct = /(\d{1,3})\s*%/.exec(f.extent);
      if (pct) a.pct = pct[1];
    }
  }
  if (f.count) {
    const n = numbers(f.count)[0];
    if (Number.isInteger(n) && n >= 1 && n <= 50) a.count = n;
  }
  if (f.start) {
    const d = date(f.start);
    if (d) {
      a.start = "Dato";
      a.startDate = d;
    } else if (has(f.start, /(snarest|asap|as soon as|omgående|immediately|straks|snarast|hurtigst)/)) a.start = "Snarest";
    else if (has(f.start, /(2 uker|2 weeks|two weeks|2 veckor|2 uger)/)) a.start = "Om 2 uker";
    else if (has(f.start, /(neste måned|next month|nästa månad|næste måned)/)) a.start = "Neste måned";
    else if (has(f.start, /(etter avtale|by agreement|enligt överenskommelse|efter aftale|negotiable)/)) a.start = "Etter avtale";
  }
  if (f.pay) {
    const n = numbers(f.pay).filter((x) => x >= 50);
    const per = has(f.pay, /(time|hour|\/t\b|timme|\bt\b|per h\b|timen)/) ? "time" : has(f.pay, /(måned|month|mnd|månad|måned)/) ? "måned" : "";
    if (n.length >= 2 && n[1] > n[0]) Object.assign(a, { payKind: "Fra-til", pay1: String(n[0]), pay2: String(n[1]) });
    else if (n.length === 1) Object.assign(a, { payKind: "Fast lønn", pay0: String(n[0]) });
    if (per && n.length) a.per = per;
  }
  if (f.headline) a.headline = f.headline.split("\n")[0];
  for (const k of ["tasks", "who", "offer", "about"]) if (f[k]) a[k] = f[k].slice(0, k === "about" ? 1000 : 4000);
  if (f.lang) {
    const w = [];
    if (has(f.lang, /(norsk|norwegian|norska)/)) w.push("Norsk");
    if (has(f.lang, /(skandinavisk|scandinavian|svensk|swedish|dansk|danish)/)) w.push("Skandinavisk");
    if (has(f.lang, /(engelsk|english|engelska)/)) w.push("Engelsk");
    if (w.length) a.wlang = w;
  }
  if (f.req) {
    const r = [];
    if (has(f.req, /(rett til å jobbe|right to work|work permit|eu\/eøs|eu\/eea|eea|eøs)/)) r.push("Rett til å jobbe i Norge");
    if (has(f.req, /(fagbrev|svennebrev|trade certificate|yrkesbevis|svendebrev|journeyman)/)) r.push("Fagbrev");
    if (has(f.req, /\b2\s*(års|years?|år)\b/)) r.push("2 års erfaring");
    if (r.length) a.req = r;
  }
  if (f.lic) {
    const l = [...new Set((String(f.lic).toUpperCase().match(/\b(BE|C1|CE|B|C|D)\b/g) || []))].filter((x) => ["B", "BE", "C1", "C", "CE", "D"].includes(x));
    if (l.length && !has(f.lic, /^(ikke|not|inget|ingen|no)\b/)) a.lic = l;
  }
  if (f.certs) {
    const c = [];
    const map = [
      ["Truck", /(truck|forklift)/],
      ["Kran", /(kran|crane)/],
      ["Fallsikring", /(fallsikring|fall protection|fallskydd)/],
      ["Varme arbeider", /(varme arbeider|hot work|heta arbeten|varmt arbejde)/],
      ["Stillas", /(stillas|scaffold|ställning)/],
      ["HMS-kort", /(hms-kort|hms kort|hse card|id card)/],
      ["Arbeidsvarsling", /(arbeidsvarsling|work zone|road work)/],
    ];
    for (const [v, re] of map) if (has(f.certs, re)) c.push(v);
    if (c.length) a.certs = c;
  }
  if (f.apply) {
    const ways = [];
    const mail = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(f.apply);
    const link = /https?:\/\/[^\s)]+/.exec(f.apply);
    const tel = /(\+?\d[\d\s]{7,14}\d)/.exec(f.apply.replace(/https?:\/\/[^\s)]+/g, ""));
    if (link) {
      ways.push("Ekstern lenke");
      a.applyLink = link[0];
    }
    if (mail) {
      ways.push("E-post");
      a.applyMail = mail[0];
    }
    if (tel && !has(f.apply, /\bsms\b/)) {
      ways.push("Telefon");
      a.applyTel = tel[1].replace(/\s+/g, " ").trim();
    } else if (tel) {
      ways.push("SMS");
      a.applyTel = tel[1].replace(/\s+/g, " ").trim();
    }
    if (ways.length) a.apply = ways;
  }
  if (f.deadline) {
    const d = date(f.deadline);
    if (d) {
      a.deadline = "Dato";
      a.deadlineDate = d;
    } else if (has(f.deadline, /(snarest|asap|as soon as|snarast|hurtigst|løpende|rolling|fortløpende)/)) a.deadline = "Snarest";
    else if (has(f.deadline, /\b(2 uker|2 weeks|two weeks|2 veckor|2 uger)\b/)) a.deadline = "2 uker";
    else if (has(f.deadline, /\b(4 uker|4 weeks|four weeks|4 veckor|4 uger)\b/)) a.deadline = "4 uker";
  }
  if (f.questions) {
    if (/^(ingen|none|nei|no|inga)\.?$/i.test(f.questions.trim())) a.pre = "Nei";
    else {
      const qs = f.questions
        .split("\n")
        .map((x) => x.replace(/^\s*(\d+[.)]|[-*•])\s*/, "").trim())
        .filter((x) => x.length > 3)
        .slice(0, 10)
        .map((x) => ({ k: `own:${x.slice(0, 200)}`, must: /\((må|must|måste|skal)\)\s*$/i.test(x) }));
      if (qs.length) {
        a.pre = "Ja";
        a.qs = qs.map((q) => ({ k: q.k.replace(/\s*\((må|must|måste|skal)\)\s*$/i, ""), must: q.must }));
      }
    }
  }
  return { country, answers: a };
}
