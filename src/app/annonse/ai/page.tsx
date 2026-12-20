import type { Metadata } from "next";
import Link from "next/link";

import CopyAddress from "@/components/annonse/CopyAddress";
import { GUIDE, GUIDE_LANGS, guideLang } from "@/components/annonse/aiGuideText";

export const metadata: Metadata = {
  title: { absolute: "Stillingsannonse med egen AI | ArbeidMatch" },
  description: "Slik skriver firmaet stillingsannonsen hos ArbeidMatch med sin egen AI-assistent: koble til én gang, fortell om jobben, les og send til kontroll.",
  alternates: { canonical: "/annonse/ai" },
};

const MCP_URL = "https://www.arbeidmatch.no/mcp";

const CSS = `
.aig{--bg:#0d1b2a;--bg2:#112236;--card:#15283e;--line:#24405f;--ink:#f3f1ea;--mut:#b5bfcc;--gold:#c9a84c;--gold2:#f0d78c;background:var(--bg);color:var(--ink);overflow-x:clip}
.aig *{box-sizing:border-box;min-width:0}
.aig .band{padding:clamp(28px,5vw,72px) max(5vw,16px)}
.aig .in{max-width:1120px;margin:0 auto}
.aig-hero{background:radial-gradient(70% 60% at 85% 10%,#c9a84c30,#0000 70%),radial-gradient(60% 60% at 0 100%,#2b5c8a55,#0000 70%),var(--bg)}
.aig-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(24px,5vw,64px);align-items:center}
.aig-lang{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 26px}
.aig-lang a{color:var(--mut);text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:14px}
.aig-lang a[aria-current]{color:#1a1405;background:linear-gradient(#f0d78c,#c9a84c);border-color:transparent;font-weight:600}
.aig h1{font-size:clamp(32px,5vw,50px);line-height:1.05;margin:0 0 18px;font-weight:700;letter-spacing:-.02em;color:var(--ink)}
.aig-lead{font-size:18px;line-height:1.6;color:var(--mut);max-width:34em;margin:0 0 24px}
.aig-facts{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 26px;padding:0;list-style:none}
.aig-facts li{border:1px solid var(--line);background:#ffffff08;border-radius:999px;padding:8px 14px;font-size:14px}
.aig-facts b{color:var(--gold2)}
.aig-start{display:inline-flex;align-items:center;min-height:46px;padding:0 22px;border-radius:12px;background:linear-gradient(#f0d78c,#c9a84c);color:#1a1405;font-weight:700;text-decoration:none;box-shadow:0 8px 20px #c9a84c33}
.aig-phone{justify-self:center;width:min(320px,100%);border-radius:36px;padding:14px;background:linear-gradient(160deg,#2a3f58,#0a1522);box-shadow:0 30px 60px #0008,inset 0 0 0 1px #ffffff1a}
.aig-scr{border-radius:24px;padding:18px 14px 16px;background:radial-gradient(60% 40% at 85% 8%,#c9a84c40,#0000 70%),linear-gradient(#13243a,#0e1c2e)}
.aig-eu{display:inline-block;background:linear-gradient(#f0d78c,#c9a84c);color:#1a1405;font-weight:700;font-size:13px;border-radius:999px;padding:4px 12px}
.aig-scr h3{font-size:20px;line-height:1.15;margin:10px 0 12px;color:var(--ink);font-weight:700}
.aig-aiw{display:flex;gap:10px;align-items:center;border-radius:14px;padding:10px;border:1px solid transparent;background:linear-gradient(135deg,#1d2f47,#132339) padding-box,linear-gradient(135deg,#f0d78c,#c9a84c 45%,#7a5f22) border-box}
.aig-aiw i{flex:none;width:36px;height:36px;border-radius:10px;background:linear-gradient(#f0d78c,#c9a84c);display:grid;place-items:center;color:#1a1405;font-style:normal;font-weight:700}
.aig-aiw b{display:block;color:var(--gold2);font-size:14px;line-height:1.25;margin-bottom:2px}
.aig-aiw span{display:block;font-size:13px;color:#d6dbe3;line-height:1.35}
.aig-opt{margin-top:8px;border:1px solid var(--line);border-radius:14px;padding:11px 14px;font-weight:600;display:flex;justify-content:space-between}
.aig-opt::after{content:"";width:16px;height:16px;border-radius:50%;border:2px solid #6d7d92}
.aig-nav{padding:14px max(5vw,16px);background:var(--bg2);border-block:1px solid var(--line)}
.aig-nav div{display:flex;gap:8px;overflow-x:auto;max-width:1120px;margin:0 auto}
.aig-nav a{flex:none;text-decoration:none;color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:8px 14px;font-size:14px}
.aig-nav a:hover,.aig-nav a:focus-visible{border-color:var(--gold);color:var(--gold2)}
.aig section:nth-of-type(even){background:var(--bg2)}
.aig section{scroll-margin-top:72px}
.aig h2{font-size:clamp(26px,3.4vw,36px);line-height:1.1;margin:0 0 8px;color:var(--ink);font-weight:700;letter-spacing:-.01em}
.aig-sub{color:var(--mut);margin:0 0 26px;max-width:40em;font-size:16px;line-height:1.6}
.aig-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}
.aig-steps li{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px}
.aig-n{grid-row:span 2;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:700;color:#1a1405;background:linear-gradient(#f0d78c,#c9a84c)}
.aig-steps b{font-size:17px}
.aig-steps p{margin:0;color:var(--mut);font-size:15.5px;line-height:1.55}
.aig-copy{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:20px;background:var(--card);border:1px solid var(--gold);border-radius:16px;padding:12px 12px 12px 18px}
.aig-copy code{font-weight:600;font-size:16px;line-height:1.4;color:var(--gold2);flex:1 1 220px;overflow-wrap:anywhere;background:none}
.aig-copy button{font-weight:600;font-size:15px;font-family:inherit;min-height:44px;padding:0 20px;border-radius:12px;border:0;background:linear-gradient(#f0d78c,#c9a84c);color:#1a1405;cursor:pointer}
.aig-say{margin-top:20px;border-left:3px solid var(--gold);background:#ffffff08;border-radius:0 14px 14px 0;padding:14px 18px}
.aig-say q{display:block;font-size:17px;font-style:italic}
.aig-say small{display:block;color:var(--mut);margin-top:6px;font-size:13px}
.aig-safe{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:14px;margin:0;padding:0;list-style:none}
.aig-safe li{border-top:2px solid var(--gold);padding-top:12px}
.aig-safe b{display:block;font-size:17px;margin-bottom:4px}
.aig-safe span{color:var(--mut);font-size:15.5px;line-height:1.55}
.aig a:focus-visible,.aig button:focus-visible{outline:3px solid #f0d78c;outline-offset:2px}
@media(max-width:760px){.aig-grid{grid-template-columns:minmax(0,1fr)}.aig-phone{width:min(300px,100%)}}
`;

const IDS = ["koble", "skriv", "send", "etterpa", "trygt"];

/** The firm's guide to the advert written by its own AI assistant, in the advert form's four languages. */
export default async function AdvertAiGuidePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const lang = guideLang((await searchParams).lang);
  const g = GUIDE[lang];
  const formHref = "/annonse/skriv";
  const steps = (list: [string, string][]) => (
    <ol className="aig-steps">
      {list.map(([title, text], i) => (
        <li key={title}>
          <span className="aig-n">{i + 1}</span>
          <b>{title}</b>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  );
  const items = (list: [string, string][]) => (
    <ul className="aig-safe">
      {list.map(([title, text]) => (
        <li key={title}>
          <b>{title}</b>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="aig" lang={g.htmlLang}>
      <style>{CSS}</style>
      <header className="band aig-hero">
        <div className="in aig-grid">
          <div>
            <nav className="aig-lang" aria-label={g.nav}>
              {GUIDE_LANGS.map((l) => (
                <Link key={l.code} href={l.code === "no" ? "/annonse/ai" : `/annonse/ai?lang=${l.code}`} aria-current={l.code === lang ? "page" : undefined} hrefLang={GUIDE[l.code].htmlLang}>
                  {l.label}
                </Link>
              ))}
            </nav>
            <h1>{g.title}</h1>
            <p className="aig-lead">{g.lead}</p>
            <ul className="aig-facts">
              {g.facts.map(([b, rest]) => (
                <li key={b + rest}>
                  {b ? <b>{b}</b> : null}
                  {rest}
                </li>
              ))}
            </ul>
            <a className="aig-start" href={formHref}>{g.start}</a>
          </div>
          <div className="aig-phone" aria-hidden="true">
            <div className="aig-scr">
              <span className="aig-eu">{g.phone.eu}</span>
              <h3>{g.phone.q}</h3>
              <div className="aig-aiw">
                <i>✦</i>
                <div>
                  <b>{g.phone.ai}</b>
                  <span>{g.phone.aiText}</span>
                </div>
              </div>
              {g.phone.countries.map((c) => (
                <div className="aig-opt" key={c}>{c}</div>
              ))}
            </div>
          </div>
        </div>
      </header>

      <nav className="aig-nav" aria-label={g.title}>
        <div>
          {g.links.map((label, i) => (
            <a key={IDS[i]} href={`#${IDS[i]}`}>{label}</a>
          ))}
        </div>
      </nav>

      <section className="band" id="koble">
        <div className="in">
          <h2>{g.s1.title}</h2>
          <p className="aig-sub">{g.s1.sub}</p>
          {steps(g.s1.steps)}
          <CopyAddress url={MCP_URL} copy={g.s1.copy} copied={g.s1.copied} fail={g.s1.copyFail} />
        </div>
      </section>

      <section className="band" id="skriv">
        <div className="in">
          <h2>{g.s2.title}</h2>
          <p className="aig-sub">{g.s2.sub}</p>
          {steps(g.s2.steps)}
          <div className="aig-say">
            <q>{g.s2.example}</q>
            <small>{g.s2.exampleNote}</small>
          </div>
        </div>
      </section>

      <section className="band" id="send">
        <div className="in">
          <h2>{g.s3.title}</h2>
          <p className="aig-sub">{g.s3.sub}</p>
          {steps(g.s3.steps)}
        </div>
      </section>

      <section className="band" id="etterpa">
        <div className="in">
          <h2>{g.after.title}</h2>
          <p className="aig-sub">{g.after.sub}</p>
          {items(g.after.items)}
        </div>
      </section>

      <section className="band" id="trygt">
        <div className="in">
          <h2>{g.safe.title}</h2>
          <p className="aig-sub">{g.safe.sub}</p>
          {items(g.safe.items)}
          <p style={{ marginTop: 28 }}>
            <a className="aig-start" href={formHref}>{g.start}</a>
          </p>
        </div>
      </section>
    </div>
  );
}
