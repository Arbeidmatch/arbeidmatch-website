import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { NextRequest } from "next/server";

import { jobbos, sha256 } from "@/lib/annonse/firmAccount";

/**
 * The firm's own assistant connects to arbeidmatch.no/mcp with OAuth 2.1
 * (authorization code with PKCE S256, dynamic client registration), written
 * here without a library (his toolkit rule). The firm says yes once, on Min
 * side; the assistant may then do for that one firm what the yes covers (its
 * scopes). Codes and tokens are kept only as sha256 (jobbos migration 026).
 */

export type Kind = "claude" | "chatgpt" | "copilot" | "other";
export const ACCESS_SECONDS = 60 * 60;
const REFRESH_DAYS = 90;

/**
 * What a firm's yes covers (jobbos migration 031): draft adverts; prices and the
 * status of its own adverts; a draft of a recruitment request. A yes given
 * before 26 December 2026 covers adverts only, until the firm says yes again.
 */
export const SCOPES = ["adverts", "insight", "requests"] as const;
export type Scope = (typeof SCOPES)[number];
export function cleanScopes(raw: unknown): Scope[] {
  const list = Array.isArray(raw) ? raw : [];
  return SCOPES.filter((s) => list.includes(s));
}
const CODE_SECONDS = 60;
const CLIENT = /^amc_[0-9a-f]{32}$/;
const TOKEN = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The site's own address, as the request reached it (www.arbeidmatch.no in production). */
export function siteOrigin(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "www.arbeidmatch.no";
  const proto = request.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Which assistant asks, by where it sends the firm back, never by the name it
 * gives itself (anyone may register as "Claude"). Anything else is "Annen assistent".
 */
const HOSTS: [Kind, RegExp][] = [
  ["claude", /^(claude\.ai|claude\.com)$/],
  ["chatgpt", /^(chatgpt\.com|chat\.openai\.com)$/],
  ["copilot", /^(copilot\.microsoft\.com|([a-z0-9-]+\.)*copilot\.microsoft\.com)$/],
];
export function kindOf(_name: string, redirectUris: string[]): Kind {
  const hosts = redirectUris.map((u) => {
    try {
      const url = new URL(u);
      return url.protocol === "https:" ? url.hostname.toLowerCase() : "";
    } catch {
      return "";
    }
  });
  for (const [kind, host] of HOSTS) if (hosts.length && hosts.every((h) => host.test(h))) return kind;
  return "other";
}

/** A redirect address an assistant may use: https, or http on this machine for a local client. */
export function validRedirect(raw: unknown): string | null {
  const s = String(raw ?? "");
  if (s.length > 2000) return null;
  try {
    const u = new URL(s);
    if (u.hash) return null;
    if (u.protocol === "https:") return s;
    if (u.protocol === "http:" && LOOPBACK.includes(u.hostname)) return s;
    // Native apps may use their own scheme (RFC 8252); never javascript: or data:.
    if (/^[a-z][a-z0-9+.-]*\.[a-z0-9+.-]+:$/.test(u.protocol)) return s;
    return null;
  } catch {
    return null;
  }
}

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];
/**
 * Whether an assistant may be answered at this address: one it registered,
 * exactly; or, for a program on the person's own machine (http on a loopback
 * host), the registered one with any port, as it opens a free one each time
 * (RFC 8252 section 7.3). Host, path and query stay the same.
 */
export function redirectAllowed(registered: string[], asked: string): boolean {
  if (registered.includes(asked)) return true;
  if (!validRedirect(asked)) return false;
  const local = (raw: string): string | null => {
    try {
      const u = new URL(raw);
      if (u.protocol !== "http:" || !LOOPBACK.includes(u.hostname) || u.username || u.password || u.hash) return null;
      return `${u.hostname}${u.pathname}${u.search}`;
    } catch {
      return null;
    }
  };
  const want = local(asked);
  return want !== null && registered.some((r) => local(r) === want);
}

export const pkceOk = (verifier: string, challenge: string) =>
  /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) && createHash("sha256").update(verifier).digest("base64url") === challenge;

const newSecret = () => randomBytes(32).toString("hex");

export async function registerClient(body: Record<string, unknown>): Promise<{ client_id: string; client_name: string; redirect_uris: string[] } | { error: string }> {
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map(validRedirect) : [];
  if (!uris.length || uris.length > 10 || uris.some((u) => !u)) return { error: "invalid_redirect_uri" };
  const name = String(body.client_name ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 120);
  const db = jobbos();
  if (!db) return { error: "server_error" };
  const client_id = `amc_${randomBytes(16).toString("hex")}`;
  const redirect_uris = uris as string[];
  const { error } = await db.from("ai_clients").insert({ client_id, name, kind: kindOf(name, redirect_uris), redirect_uris });
  if (error) return { error: "server_error" };
  return { client_id, client_name: name, redirect_uris };
}

export type ClientRow = { client_id: string; name: string; kind: Kind; redirect_uris: string[] };

/**
 * An assistant may name itself by the address of its own client document
 * (OAuth Client ID Metadata Documents, the MCP spec of 2025-11-25; Claude's
 * default "Claude's OAuth client (CIMD)"). Only the assistants' own hosts are
 * read, over https, so the address can never point the server at anything else.
 */
const CIMD_HOSTS = /^(claude.ai|claude.com|chatgpt.com|openai.com|([a-z0-9-]+.)*microsoft.com)$/;
export function documentClientUrl(raw: string): URL | null {
  if (raw.length > 500) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.port || u.username || u.password || u.hash || u.pathname.length < 2) return null;
    if (u.pathname.split("/").some((seg) => seg === "." || seg === "..")) return null;
    return CIMD_HOSTS.test(u.hostname.toLowerCase()) ? u : null;
  } catch {
    return null;
  }
}

/** The row key of a client that names itself by its document's address (the table keeps amc_ ids). */
export function clientKey(raw: string): string {
  return documentClientUrl(raw) ? `amc_${sha256(raw).slice(0, 32)}` : raw;
}

/** The redirect addresses a client document allows, or null when it is not one (client_id must equal its own address). */
export function readClientDocument(raw: string, doc: unknown): { name: string; redirect_uris: string[] } | null {
  if (!doc || typeof doc !== "object") return null;
  const d = doc as Record<string, unknown>;
  if (d.client_id !== raw || !Array.isArray(d.redirect_uris)) return null;
  const uris = d.redirect_uris.map(validRedirect);
  if (!uris.length || uris.length > 10 || uris.some((u) => !u)) return null;
  const name = String(d.client_name ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 120);
  return { name, redirect_uris: uris as string[] };
}

async function clientFromDocument(raw: string): Promise<ClientRow | null> {
  const url = documentClientUrl(raw);
  if (!url) return null;
  let doc: unknown;
  try {
    const res = await fetch(url, { redirect: "error", cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > 65536) return null;
    doc = JSON.parse(text);
  } catch {
    return null;
  }
  const read = readClientDocument(raw, doc);
  const db = jobbos();
  if (!read || !db) return null;
  const row: ClientRow = { client_id: clientKey(raw), name: read.name, kind: kindOf(read.name, read.redirect_uris), redirect_uris: read.redirect_uris };
  const { error } = await db.from("ai_clients").upsert(row, { onConflict: "client_id" });
  return error ? null : row;
}

export async function clientById(id: string): Promise<ClientRow | null> {
  if (documentClientUrl(id)) return clientFromDocument(id);
  if (!CLIENT.test(id)) return null;
  const db = jobbos();
  if (!db) return null;
  const { data } = await db.from("ai_clients").select("client_id,name,kind,redirect_uris").eq("client_id", id).maybeSingle();
  return (data as ClientRow | null) ?? null;
}

/** The assistant's request, kept until the firm answers on Min side. */
export async function openRequest(p: { clientId: string; redirectUri: string; state: string | null; challenge: string }): Promise<string | null> {
  const db = jobbos();
  if (!db) return null;
  const { data, error } = await db
    .from("ai_requests")
    .insert({ client_id: p.clientId, redirect_uri: p.redirectUri, state: p.state, challenge: p.challenge })
    .select("id")
    .single();
  return error || !data ? null : String((data as { id: string }).id);
}

export type PendingRequest = { id: string; kind: Kind; name: string };

export async function pendingRequest(id: string): Promise<(PendingRequest & { redirectUri: string; state: string | null; challenge: string; clientId: string }) | null> {
  if (!UUID.test(id)) return null;
  const db = jobbos();
  if (!db) return null;
  const { data } = await db
    .from("ai_requests")
    .select("id,client_id,redirect_uri,state,challenge,expires_at,ai_clients(name,kind)")
    .eq("id", id)
    .maybeSingle();
  const r = data as null | { id: string; client_id: string; redirect_uri: string; state: string | null; challenge: string; expires_at: string; ai_clients: { name: string; kind: Kind } | null };
  if (!r || new Date(r.expires_at).getTime() <= Date.now() || !r.ai_clients) return null;
  return { id: r.id, kind: r.ai_clients.kind, name: r.ai_clients.name, redirectUri: r.redirect_uri, state: r.state, challenge: r.challenge, clientId: r.client_id };
}

function withParams(uri: string, params: Record<string, string | null>): string {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v !== null) u.searchParams.set(k, v);
  return u.toString();
}

/** "Tillat": the grant for this person at this firm (one per assistant; it never speaks for a colleague), and a one-time code back to the assistant. */
export async function approveRequest(id: string, accountId: string, firmId: string, iss: string): Promise<string | null> {
  const req = await pendingRequest(id);
  const db = jobbos();
  if (!req || !db) return null;
  await db.from("ai_requests").delete().eq("id", id);
  const { data: existing } = await db
    .from("ai_grants")
    .select("id")
    .eq("client_id", req.clientId)
    .eq("firm_id", firmId)
    .eq("account_id", accountId)
    .is("revoked_at", null)
    .maybeSingle();
  let grantId = existing ? String((existing as { id: string }).id) : "";
  // The yes given now covers what the sheet says now, for an assistant connected before too.
  if (grantId) {
    const { error } = await db.from("ai_grants").update({ scopes: [...SCOPES] }).eq("id", grantId);
    if (error) return null;
  } else {
    const { data, error } = await db.from("ai_grants").insert({ client_id: req.clientId, account_id: accountId, firm_id: firmId, scopes: [...SCOPES] }).select("id").single();
    if (error || !data) return null;
    grantId = String((data as { id: string }).id);
  }
  const code = newSecret();
  const { error } = await db.from("ai_tokens").insert({
    hash: sha256(code),
    kind: "code",
    grant_id: grantId,
    redirect_uri: req.redirectUri,
    challenge: req.challenge,
    expires_at: new Date(Date.now() + CODE_SECONDS * 1000).toISOString(),
  });
  if (error) return null;
  return withParams(req.redirectUri, { code, state: req.state, iss });
}

/** "Avbryt": the assistant is told no. */
export async function denyRequest(id: string): Promise<string | null> {
  const req = await pendingRequest(id);
  const db = jobbos();
  if (!req || !db) return null;
  await db.from("ai_requests").delete().eq("id", id);
  return withParams(req.redirectUri, { error: "access_denied", state: req.state });
}

async function issueTokens(grantId: string): Promise<{ access_token: string; refresh_token: string; token_type: "Bearer"; expires_in: number; scope: string } | null> {
  const db = jobbos();
  if (!db) return null;
  const access = newSecret();
  const refresh = newSecret();
  const { error } = await db.from("ai_tokens").insert([
    { hash: sha256(access), kind: "access", grant_id: grantId, expires_at: new Date(Date.now() + ACCESS_SECONDS * 1000).toISOString() },
    { hash: sha256(refresh), kind: "refresh", grant_id: grantId, expires_at: new Date(Date.now() + REFRESH_DAYS * 86400 * 1000).toISOString() },
  ]);
  if (error) return null;
  const { data } = await db.from("ai_grants").update({ last_used_at: new Date().toISOString() }).eq("id", grantId).select("scopes").maybeSingle();
  const scope = cleanScopes((data as { scopes?: unknown } | null)?.scopes).join(" ") || "adverts";
  return { access_token: access, refresh_token: refresh, token_type: "Bearer", expires_in: ACCESS_SECONDS, scope };
}

type TokenRow = { hash: string; kind: string; grant_id: string; redirect_uri: string | null; challenge: string | null; expires_at: string; used_at: string | null; ai_grants: { client_id: string; revoked_at: string | null } | null };

/** Takes a code or refresh token once: a second use is refused and ends the grant (a stolen token). */
async function takeOnce(secret: string, kind: "code" | "refresh"): Promise<TokenRow | null> {
  if (!TOKEN.test(secret)) return null;
  const db = jobbos();
  if (!db) return null;
  const hash = sha256(secret);
  const { data } = await db
    .from("ai_tokens")
    .select("hash,kind,grant_id,redirect_uri,challenge,expires_at,used_at,ai_grants(client_id,revoked_at)")
    .eq("hash", hash)
    .eq("kind", kind)
    .maybeSingle();
  const row = data as TokenRow | null;
  if (!row || !row.ai_grants || row.ai_grants.revoked_at) return null;
  if (row.used_at) {
    await revokeGrantById(row.grant_id);
    return null;
  }
  const { data: taken } = await db.from("ai_tokens").update({ used_at: new Date().toISOString() }).eq("hash", hash).is("used_at", null).select("hash");
  if (!taken || !(taken as unknown[]).length) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;
  return row;
}

export async function exchangeCode(p: { code: string; verifier: string; clientId: string; redirectUri: string }) {
  const row = await takeOnce(p.code, "code");
  if (!row || row.ai_grants?.client_id !== p.clientId || row.redirect_uri !== p.redirectUri || !row.challenge || !pkceOk(p.verifier, row.challenge)) return null;
  return issueTokens(row.grant_id);
}

export async function refreshTokens(p: { refresh: string; clientId: string }) {
  const row = await takeOnce(p.refresh, "refresh");
  if (!row || row.ai_grants?.client_id !== p.clientId) return null;
  return issueTokens(row.grant_id);
}

export async function revokeToken(secret: string): Promise<void> {
  if (!TOKEN.test(secret)) return;
  const db = jobbos();
  if (!db) return;
  await db.from("ai_tokens").update({ expires_at: new Date().toISOString(), used_at: new Date().toISOString() }).eq("hash", sha256(secret));
}

export type Caller = { grantId: string; accountId: string; firmId: string; clientId: string; admin: boolean; scopes: Scope[] };

/** The firm an access token speaks for, while the token and its grant live. */
export async function bearer(request: Request): Promise<Caller | null> {
  const m = /^Bearer\s+([0-9a-f]{64})$/i.exec(request.headers.get("authorization") ?? "");
  if (!m) return null;
  const db = jobbos();
  if (!db) return null;
  const { data } = await db
    .from("ai_tokens")
    .select("expires_at,grant_id,ai_grants(account_id,firm_id,client_id,scopes,revoked_at)")
    .eq("hash", sha256(m[1].toLowerCase()))
    .eq("kind", "access")
    .maybeSingle();
  const row = data as null | { expires_at: string; grant_id: string; ai_grants: { account_id: string; firm_id: string; client_id: string; scopes: unknown; revoked_at: string | null } | null };
  if (!row || !row.ai_grants || row.ai_grants.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) return null;
  // The person who said yes must still belong to the firm.
  const { data: member } = await db.from("firm_members").select("role").eq("firm_id", row.ai_grants.firm_id).eq("account_id", row.ai_grants.account_id).maybeSingle();
  if (!member) return null;
  return { grantId: row.grant_id, accountId: row.ai_grants.account_id, firmId: row.ai_grants.firm_id, clientId: row.ai_grants.client_id, admin: (member as { role?: string }).role === "admin", scopes: cleanScopes(row.ai_grants.scopes) };
}

export async function touchGrant(grantId: string): Promise<void> {
  const db = jobbos();
  if (db) await db.from("ai_grants").update({ last_used_at: new Date().toISOString() }).eq("id", grantId);
}

async function revokeGrantById(grantId: string): Promise<void> {
  const db = jobbos();
  if (!db) return;
  await db.from("ai_grants").update({ revoked_at: new Date().toISOString() }).eq("id", grantId);
  await db.from("ai_tokens").delete().eq("grant_id", grantId);
}

/** "Koble fra" on Min side: the grant ends and every token of it stops at once. */
export async function revokeGrant(grantId: string, firmId: string): Promise<boolean> {
  if (!UUID.test(grantId)) return false;
  const db = jobbos();
  if (!db) return false;
  const { data } = await db.from("ai_grants").select("id").eq("id", grantId).eq("firm_id", firmId).is("revoked_at", null).maybeSingle();
  if (!data) return false;
  await revokeGrantById(grantId);
  return true;
}

/** "Tilkoblede assistenter": the firm's live grants. */
export async function firmGrants(firmId: string): Promise<{ id: string; kind: Kind; name: string; created_at: string }[]> {
  const db = jobbos();
  if (!db) return [];
  const { data } = await db
    .from("ai_grants")
    .select("id,created_at,ai_clients(name,kind)")
    .eq("firm_id", firmId)
    .is("revoked_at", null)
    .order("created_at", { ascending: true });
  return ((data ?? []) as unknown as { id: string; created_at: string; ai_clients: { name: string; kind: Kind } | null }[]).map((g) => ({
    id: g.id,
    created_at: g.created_at,
    kind: g.ai_clients?.kind ?? "other",
    name: g.ai_clients?.name ?? "",
  }));
}
