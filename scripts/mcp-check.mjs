// Walks the firm-assistant connection end to end as an assistant would
// (ORDER 1201): metadata, the refusal without a token, registration, the
// firm's yes (with a TEST firm's session cookie), the code for tokens, the
// ten tools, a saved draft that opens in the form, refresh rotation, and
// "Koble fra" stopping the next call. Writes only to the TEST firm.
//
// Run: BASE=https://www.arbeidmatch.no AM_FIRM=<TEST firm session token> node scripts/mcp-check.mjs
import { createHash, randomBytes } from "node:crypto";

const BASE = process.env.BASE || "http://localhost:3000";
const COOKIE = `am_firm=${process.env.AM_FIRM || ""}`;
let failed = 0;
const check = (label, ok, extra = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${extra ? ` - ${extra}` : ""}`);
  if (!ok) failed++;
};
const json = async (r) => r.json().catch(() => null);

const prm = await json(await fetch(`${BASE}/.well-known/oauth-protected-resource`));
check("protected-resource metadata", prm?.resource?.endsWith("/mcp"), prm?.resource);
const asm = await json(await fetch(`${BASE}/.well-known/oauth-authorization-server`));
check("authorization-server metadata", asm?.code_challenge_methods_supported?.includes("S256"));

const anon = await fetch(`${BASE}/mcp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) });
check("no token: 401 with resource_metadata", anon.status === 401 && /resource_metadata=/.test(anon.headers.get("www-authenticate") || ""));

const redirect = "http://localhost:9/callback";
const reg = await json(await fetch(asm.registration_endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client_name: "ArbeidMatch check", redirect_uris: [redirect] }) }));
check("dynamic registration", /^amc_/.test(reg?.client_id || ""));

const verifier = randomBytes(40).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");
const auth = new URL(asm.authorization_endpoint);
for (const [k, v] of Object.entries({ response_type: "code", client_id: reg.client_id, redirect_uri: redirect, code_challenge: challenge, code_challenge_method: "S256", state: "xyz" })) auth.searchParams.set(k, v);
const az = await fetch(auth, { redirect: "manual" });
const koble = new URL(az.headers.get("location") || "http://x/").searchParams.get("koble");
check("authorize sends the firm to Min side", az.status === 302 && !!koble, az.headers.get("location"));

const ask = await json(await fetch(`${BASE}/api/annonse/ai?koble=${koble}`, { headers: { cookie: COOKIE } }));
check("Min side sees which assistant asks", ask?.ok === true, JSON.stringify(ask));
const yes = await json(await fetch(`${BASE}/api/annonse/ai`, { method: "POST", headers: { "Content-Type": "application/json", cookie: COOKIE }, body: JSON.stringify({ koble, allow: true }) }));
const back = new URL(yes?.redirect || "http://x/");
check("Tillat answers the assistant with a code and its state", !!back.searchParams.get("code") && back.searchParams.get("state") === "xyz");

const tok = async (body) => json(await fetch(asm.token_endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) }));
const bad = await tok({ grant_type: "authorization_code", code: back.searchParams.get("code"), code_verifier: "x".repeat(43), client_id: reg.client_id, redirect_uri: redirect });
check("a wrong verifier is refused", bad?.error === "invalid_grant");
// The code was taken by the wrong verifier: ask again for a fresh one.
const az2 = await fetch(auth, { redirect: "manual" });
const koble2 = new URL(az2.headers.get("location")).searchParams.get("koble");
const yes2 = await json(await fetch(`${BASE}/api/annonse/ai`, { method: "POST", headers: { "Content-Type": "application/json", cookie: COOKIE }, body: JSON.stringify({ koble: koble2, allow: true }) }));
const code = new URL(yes2.redirect).searchParams.get("code");
const t1 = await tok({ grant_type: "authorization_code", code, code_verifier: verifier, client_id: reg.client_id, redirect_uri: redirect });
check("code for tokens", !!t1?.access_token && !!t1?.refresh_token);

let access = t1.access_token;
let n = 1;
const rpc = async (method, params) => {
  const r = await fetch(`${BASE}/mcp`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${access}` }, body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method, params }) });
  return { status: r.status, body: await json(r) };
};
const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "check", version: "1" } });
check("initialize", init.body?.result?.serverInfo?.name === "arbeidmatch");
const list = await rpc("tools/list", {});
check("ten tools", list.body?.result?.tools?.length === 10, (list.body?.result?.tools || []).map((t) => t.name).join(", "));
const call = async (name, args) => (await rpc("tools/call", { name, arguments: args })).body?.result;
const occ = await call("find_occupation", { query: "tømrer" });
check("find_occupation", occ?.structuredContent?.occupations?.some((o) => o.code === "7115"));
const pl = await call("find_place", { query: "7010" });
check("find_place", pl?.structuredContent?.places?.[0]?.place === "Trondheim");
const firm = await call("get_firm", {});
check("get_firm sees its own firm", /TEST/.test(firm?.structuredContent?.firm?.name || ""), firm?.structuredContent?.firm?.name);
const rules = await call("get_rules", { country: "no" });
check("get_rules", /age/.test(rules?.structuredContent?.rules || ""));
const advert = {
  title: "Tømrer", industry: ["7115"], type: "Fast stilling", extent: "Heltid", count: 2, wdays: ["Ukedager"], whours: ["Dagtid"],
  start: "Snarest", places: ["Trondheim"], payKind: "Fast lønn", pay0: "285", per: "time", tasks: "Bygging av rekkehus.", who: "Tømrer med fagbrev.",
  offer: "Fast stilling.", wlang: ["Norsk"], headline: "TEST Tømrer i Trondheim", about: "TEST byggfirma.", apply: ["E-post"], applyMail: "jobb@test.arbeidmatch.invalid", deadline: "4 uker",
};
const chk = await call("check_advert", { advert: { ...advert, who: "Bare menn under 40." } });
check("check_advert finds gender and age", (chk?.structuredContent?.problems || []).length >= 2);
const saved = await call("save_draft", { advert, country: "no" });
const nr = saved?.structuredContent?.number;
check("save_draft: a draft, not published", /^AM-\d{6}$/.test(nr || "") && saved.structuredContent.published === false && saved.structuredContent.missing.length === 0, nr);
const stats = await call("get_advert_stats", {});
check("get_advert_stats answers for the firm's own adverts", Array.isArray(stats?.structuredContent?.adverts), JSON.stringify((stats?.structuredContent?.adverts || []).map((a) => [a.number, a.views, a.applyClicks, a.last7Days])));
const bundle = await call("get_bundle", {});
check("get_bundle reads the adverts left", typeof bundle?.structuredContent?.advertsLeft === "number", String(bundle?.structuredContent?.advertsLeft));
const extra = [];
if (bundle?.structuredContent?.advertsLeft > 0) {
  const withBundle = await call("save_draft", { advert, country: "no", use_bundle: true });
  const bn = withBundle?.structuredContent?.number;
  extra.push(bn);
  const bo = await json(await fetch(`${BASE}/api/annonse/ai?utkast=${bn}`, { headers: { cookie: COOKIE } }));
  check("use_bundle sets Synlig, 30 days on the draft, still not published", withBundle?.structuredContent?.published === false && bo?.content?.pk === "synlig" && Number(bo?.content?.days) === 30, bn);
} else {
  const noBundle = await rpc("tools/call", { name: "save_draft", arguments: { advert, country: "no", use_bundle: true } });
  check("use_bundle without adverts left is refused", noBundle.body?.result?.isError === true || !!noBundle.body?.error);
}
const opened = await json(await fetch(`${BASE}/api/annonse/ai?utkast=${nr}`, { headers: { cookie: COOKIE } }));
check("the draft opens in the form with its answers", opened?.content?.title === "Tømrer" && opened?.content?.city === "Trondheim");

const t2 = await tok({ grant_type: "refresh_token", refresh_token: t1.refresh_token, client_id: reg.client_id });
check("refresh gives new tokens", !!t2?.access_token && t2.refresh_token !== t1.refresh_token);
access = t2.access_token;

// A code used twice is refused, and the grant it came from ends (a stolen code): checked last but one.
const again = await tok({ grant_type: "authorization_code", code, code_verifier: verifier, client_id: reg.client_id, redirect_uri: redirect });
check("a code works once", again?.error === "invalid_grant");
const afterReuse = await rpc("tools/list", {});
check("a reused code ends the grant", afterReuse.status === 401);
// Connect again for the Min side checks.
const az3 = await fetch(auth, { redirect: "manual" });
const koble3 = new URL(az3.headers.get("location")).searchParams.get("koble");
const yes3 = await json(await fetch(`${BASE}/api/annonse/ai`, { method: "POST", headers: { "Content-Type": "application/json", cookie: COOKIE }, body: JSON.stringify({ koble: koble3, allow: true }) }));
const t3 = await tok({ grant_type: "authorization_code", code: new URL(yes3.redirect).searchParams.get("code"), code_verifier: verifier, client_id: reg.client_id, redirect_uri: redirect });
access = t3.access_token;
check("connected again", (await rpc("tools/list", {})).status === 200);
const grants = await json(await fetch(`${BASE}/api/annonse/ai?grants=1`, { headers: { cookie: COOKIE } }));
const g = (grants?.grants || []).find(Boolean);
check("Min side lists the connected assistant", !!g, g ? `${g.kind} ${g.created_at}` : "");
const off = await json(await fetch(`${BASE}/api/annonse/ai`, { method: "POST", headers: { "Content-Type": "application/json", cookie: COOKIE }, body: JSON.stringify({ revoke: g?.id }) }));
check("Koble fra", off?.ok === true);
const after = await rpc("tools/list", {});
check("after Koble fra the next call is refused", after.status === 401);

console.log(failed ? `${failed} failed` : "all passed");
console.log(`drafts to delete: ${[nr, ...extra].join(", ")}; client: ${reg.client_id}`);
process.exit(failed ? 1 : 0);
