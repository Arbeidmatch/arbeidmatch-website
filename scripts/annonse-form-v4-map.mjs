// The new look of the advert form (ORDER 1275 DO 7) keeps its own state S, as
// the approved mockup of 22.12.2026 draws it. Drafts, the send route, Min side
// copies and the assistant's drafts use the live form's keys (the page of
// 18.12.2026; src/lib/annonse/ai/form.ts FIELDS). These two functions convert
// at the edge, so nothing on the server changes:
//   toContent(S)        -> { country, content } for /api/annonse/utkast and /send
//   fromContent(c, cc)  -> the part of S the content fills in
//
// scripts/build-annonse-form-v4.mjs inlines this file into the page (without
// the word "export"); src/lib/annonse/ai/v4Map.test.ts tests it.

const V4_COUNTRY = { Norge: "no", Sverige: "se", Danmark: "dk" };
const V4_DATE = "Velg dato";
const V4_FROM_DATE = "Fra en dato";
const V4_FROM_SOON = "Så snart den er godkjent";

const v4list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x) : []);
const v4str = (v) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** The new page's state as the live form's content. */
/**
 * @param {any} S
 * @returns {{ country: string, content: Record<string, any> }}
 */
export function toContent(S) {
  const s = S || {};
  const places = v4list(s.places).length ? v4list(s.places) : v4str(s.place).trim() ? [v4str(s.place).trim()] : [];
  const range = s.pay === "Lønnsspenn";
  const content = {
    title: v4str(s.title),
    industry: s.occCode ? [v4str(s.occCode)] : [],
    indQ: v4str(s.occ),
    type: v4str(s.type),
    extent: v4str(s.ext),
    pct: s.ext === "Deltid" ? v4str(s.pct) : "",
    count: Number.isInteger(s.n) && s.n > 0 ? s.n : 1,
    wdays: v4list(s.days),
    whours: v4list(s.tod),
    arr: s.shift ? [v4str(s.shift)] : [],
    start: s.start === V4_DATE ? "Dato" : v4str(s.start),
    startDate: s.start === V4_DATE ? v4str(s.startDate) : "",
    places,
    city: places[0] || "",
    postcode: v4str(s.postcode),
    street: v4str(s.street),
    payKind: range ? "Fra-til" : s.pay === "Fast lønn" ? "Fast lønn" : "",
    pay0: range ? "" : v4str(s.p0),
    pay1: range ? v4str(s.p0) : "",
    pay2: range ? v4str(s.p1) : "",
    per: s.per === "Måned" ? "måned" : s.per === "Time" ? "time" : "",
    tasks: v4str(s.tasks),
    who: v4str(s.who),
    offer: v4str(s.offer),
    ben: v4list(s.perks),
    wlang: v4list(s.slang),
    req: v4list(s.req),
    lic: v4list(s.lic),
    certs: v4list(s.cert),
    headline: v4str(s.head),
    about: v4str(s.about),
    web: v4str(s.web),
    sector: v4str(s.sector),
    apply: v4list(s.apply),
    applyLink: v4str(s.link),
    applyMail: v4str(s.mail),
    applyTel: v4str(s.tel),
    deadline: s.due === V4_DATE ? "Dato" : v4str(s.due),
    deadlineDate: s.due === V4_DATE ? v4str(s.dueDate) : "",
    pre: v4str(s.pre),
    qs: s.pre === "Ja" && Array.isArray(s.qs) ? s.qs.filter((q) => q && typeof q.k === "string" && q.k) : [],
    email: v4str(s.cmail).trim().toLowerCase(),
    contact: v4str(s.cname),
    phone: v4str(s.cphone),
    invWay: s.inv === "E-post" ? "E-post" : s.inv === "EHF" ? "EHF" : "",
    pk: v4str(s.pk),
    days: Number.isInteger(s.ddays) ? s.ddays : 0,
    visible: s.from === V4_FROM_DATE ? "Dato" : s.from === V4_FROM_SOON ? "Etter godkjenning" : "",
    visDate: s.from === V4_FROM_DATE ? v4str(s.fromDate) : "",
    terms: s.ok === 1 || s.ok === true,
    privacy: s.ok === 1 || s.ok === true,
    lawful: s.ok === 1 || s.ok === true,
  };
  if (Array.isArray(s.orgSel)) content.orgSel = s.orgSel;
  return { country: V4_COUNTRY[s.cty] || "", content };
}

/** The live form's content (a saved draft, a Min side copy, an assistant's draft) as the new page's state. */
/**
 * @param {any} c
 * @param {string} [country]
 * @returns {Record<string, any>}
 */
export function fromContent(c, country) {
  /** @type {Record<string, any>} */
  const o = {};
  if (!c || typeof c !== "object") return o;
  const cty = Object.keys(V4_COUNTRY).find((k) => V4_COUNTRY[k] === country);
  if (cty) o.cty = cty;
  const str = (k, to) => {
    if (typeof c[k] === "string" && c[k]) o[to] = c[k];
  };
  const list = (k, to) => {
    if (Array.isArray(c[k]) && c[k].length) o[to] = v4list(c[k]);
  };
  str("title", "title");
  if (Array.isArray(c.industry) && typeof c.industry[0] === "string") o.occCode = c.industry[0];
  str("indQ", "occ");
  str("type", "type");
  str("extent", "ext");
  str("pct", "pct");
  if (Number.isInteger(c.count) && c.count > 0) o.n = c.count;
  list("wdays", "days");
  list("whours", "tod");
  if (Array.isArray(c.arr) && typeof c.arr[0] === "string") o.shift = c.arr[0];
  if (c.start === "Dato") {
    o.start = V4_DATE;
    str("startDate", "startDate");
  } else str("start", "start");
  const places = v4list(c.places).length ? v4list(c.places) : typeof c.city === "string" && c.city ? [c.city] : [];
  if (places.length) {
    o.places = places;
    o.place = places[0];
  }
  str("postcode", "postcode");
  str("street", "street");
  if (c.payKind === "Fra-til") {
    o.pay = "Lønnsspenn";
    str("pay1", "p0");
    str("pay2", "p1");
  } else if (c.payKind === "Fast lønn") {
    o.pay = "Fast lønn";
    str("pay0", "p0");
  }
  if (c.per === "måned") o.per = "Måned";
  else if (c.per === "time") o.per = "Time";
  str("tasks", "tasks");
  str("who", "who");
  str("offer", "offer");
  list("ben", "perks");
  list("wlang", "slang");
  list("req", "req");
  list("lic", "lic");
  list("certs", "cert");
  str("headline", "head");
  str("about", "about");
  str("web", "web");
  str("sector", "sector");
  list("apply", "apply");
  str("applyLink", "link");
  str("applyMail", "mail");
  str("applyTel", "tel");
  if (c.deadline === "Dato") {
    o.due = V4_DATE;
    str("deadlineDate", "dueDate");
  } else str("deadline", "due");
  str("pre", "pre");
  if (Array.isArray(c.qs) && c.qs.length) o.qs = c.qs.filter((q) => q && typeof q.k === "string");
  str("email", "cmail");
  str("contact", "cname");
  str("phone", "cphone");
  if (c.invWay === "EHF" || c.invWay === "E-post") o.inv = c.invWay;
  if (Array.isArray(c.orgSel)) o.orgSel = c.orgSel;
  str("pk", "pk");
  if (Number.isInteger(c.days) && c.days > 0) o.ddays = c.days;
  if (c.visible === "Dato") {
    o.from = V4_FROM_DATE;
    str("visDate", "fromDate");
  } else if (c.visible === "Etter godkjenning") o.from = V4_FROM_SOON;
  return o;
}
