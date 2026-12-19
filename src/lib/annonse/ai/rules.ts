/**
 * "Hva som er lov i en annonse" and "En kontroll før dere sender" (the approved
 * page's eight things for the firm's assistant): the country's rules as a
 * reviewed text kept here, never fetched, and a check of an advert's text.
 * The patterns are JobbOS's own (jobbos lib/ad-legality.ts), so the assistant
 * follows the same rules as our review.
 */

export type Country = "no" | "se" | "dk";

const LAW: Record<Country, { equality: string; work: string }> = {
  no: { equality: "likestillings- og diskrimineringsloven §§ 29-30", work: "arbeidsmiljøloven § 13-1" },
  se: { equality: "diskrimineringslagen (2008:567) kap. 2", work: "diskrimineringslagen (2008:567) kap. 2" },
  dk: { equality: "forskelsbehandlingsloven og ligebehandlingsloven", work: "forskelsbehandlingsloven § 4" },
};

/** The rules for an advert in the country, in plain words for the assistant. */
export function rulesFor(country: Country): string {
  const l = LAW[country];
  return [
    `Rules for a job advert in ${country === "no" ? "Norway" : country === "se" ? "Sweden" : "Denmark"} (${l.equality}; ${l.work}):`,
    "- Never ask for an age, an age band, or \"young\" candidates. Ask for the years of experience the work needs.",
    "- Never ask for a gender (men only, women only), pregnancy, children or family plans.",
    "- Never ask for an ethnicity, a nationality, a religion, a sexual orientation, a political view or union membership.",
    "- Never refuse disabled people or ask for full health. Describe what the job physically involves instead.",
    "- Do not refuse part-time or fixed-term workers as a class; state the hours the job has.",
    "- A language demand is lawful only when the work needs it: say the level the job uses and why.",
    "- Lawful and welcome: the right to work in the country, EU/EEA citizenship, trade certificates (fagbrev), the certificates and driving licences the law or the work demands, years of experience.",
    "- Pay is required on this form (the EU pay transparency rule): a fixed pay or a from-to range, per hour or per month, in the country's currency.",
    "- Pre-screening questions may not touch age, health, family, religion or union membership. Answers are never stored.",
    "- Write the advert in the firm's own name, in the third person about the job, with concrete facts instead of empty phrases.",
  ].join("\n");
}

type Rule = { what: string; pattern: RegExp; fix: string | null };

const LAWFUL = [
  /\b(eu|eea|e[øo]s)[\s/-]*(and|og|\/)?[\s/-]*(eea|e[øo]s)?\s*(passport|pass|citizen|statsborger|nationals?)\b/i,
  /\b(right to work|arbeidstillatelse|work permit|d-?nummer|d-?number)\b/i,
];

const RULES: Rule[] = [
  { what: "pregnancy or children", pattern: /\b(pregnan\w*|gravid\w*|planning (to have )?children|barneplaner|plans? for (children|family)|no children|uten barn)\b/i, fix: null },
  { what: "religion", pattern: /\b(christian|muslim|jewish|religion|religi[øo]s|tros(samfunn|retning)|livssyn|non-?religious)\b/i, fix: null },
  { what: "ethnicity or nationality", pattern: /\b(only\s+(polish|romanian|lithuanian|norwegian|swedish|ukrainian)\w*|(polish|romanian|lithuanian|ukrainian)\s+(only|workers only)|kun\s+(norske|polske|rumenske)|etnisk\w*|ethnicity|nationality required|nasjonalitet)\b/i, fix: "Say what the work needs: the trade, the papers, and the right to work in the country." },
  { what: "disability or health", pattern: /\b(no disabilit\w*|able-?bodied|uf[øo]r\w*|funksjonsnedsettelse|handicap\w*|fully fit|helt frisk)\b/i, fix: "Describe what the job physically involves." },
  { what: "gender", pattern: /\b(men only|women only|kun menn|kun kvinner|bare menn|bare kvinner|male only|female only|heterosexual|kj[øo]nnsidentitet|transgender)\b/i, fix: null },
  { what: "age", pattern: /\b(under\s*\d{2}\s*(years|[åa]r)?|over\s*\d{2}\s*(years|[åa]r)?|age\s*(limit|under|over|max)|maks\s*alder|ung\w*\s+s[øo]ker|young (team|candidates?)|\d{2}\s*-\s*\d{2}\s*(years|[åa]r))\b/i, fix: "Ask for the years of experience the work needs, not the age of the person." },
  { what: "politics or union", pattern: /\b(union member\w*|non-?union|fagforening\w*|uorganisert|political (view|opinion|party)|politisk\w*)\b/i, fix: null },
  { what: "part-time or fixed-term refused", pattern: /\b(no part-?time\w*|full-?time only|kun heltid|ingen deltid|no fixed-?term|ingen midlertidig)\b/i, fix: "State the hours the job actually has." },
  { what: "language demand", pattern: /\b(norsktalende|must speak norwegian|fluent norwegian|flytende norsk|morsm[åa]l norsk|native norwegian)\b/i, fix: "Keep it only if the work needs it, and say why; otherwise ask for the level the job uses." },
];

const TEXT_KEYS = ["title", "headline", "tasks", "who", "offer", "about", "engHead", "engText"] as const;

/** Sentences in the advert that the rules do not allow, with what to write instead. */
export function checkText(a: Record<string, unknown>): { field: string; problem: string; quote: string; fix: string }[] {
  const out: { field: string; problem: string; quote: string; fix: string }[] = [];
  const own = Array.isArray(a.qs) ? (a.qs as { k?: string }[]).map((q) => String(q.k ?? "")).filter((k) => k.startsWith("own:")) : [];
  const texts: [string, string][] = [...TEXT_KEYS.map((k) => [k, String(a[k] ?? "")] as [string, string]), ...own.map((k) => ["qs", k.slice(4)] as [string, string])];
  for (const [field, text] of texts) {
    if (!text.trim()) continue;
    for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
      if (LAWFUL.some((p) => p.test(sentence))) continue;
      for (const r of RULES) {
        const m = r.pattern.exec(sentence);
        if (m) out.push({ field, problem: r.what, quote: m[0], fix: r.fix ?? "Remove it: there is no lawful version of this demand." });
      }
    }
  }
  return out;
}
