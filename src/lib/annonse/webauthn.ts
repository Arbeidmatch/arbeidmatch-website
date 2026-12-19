import { createHash, createHmac, createPublicKey, timingSafeEqual, verify, type KeyObject } from "crypto";

/**
 * Passkeys ("Logg inn med fingeravtrykk") for the advert form, checked here
 * without a library: none is on the toolkit card, and what costs nothing to
 * build we build (his toolkit rule). Only what a sign-in needs: the client data,
 * the authenticator data, the COSE public key (ES256 or RS256) and the
 * signature. Attestation is not asked for ("none"), so nothing about the device
 * is kept. Pure functions, tested with keys made in the test.
 */

export const ES256 = -7;
export const RS256 = -257;

export const b64url = (buf: Buffer | Uint8Array): string => Buffer.from(buf).toString("base64url");
export const fromB64url = (s: string): Buffer => Buffer.from(s, "base64url");

// ---------- CBOR, the subset an authenticator writes ----------

type Cbor = number | bigint | string | Buffer | boolean | null | undefined | Cbor[] | Map<Cbor, Cbor>;

export function decodeCbor(buf: Buffer): { value: Cbor; end: number } {
  let p = 0;
  const need = (n: number) => {
    if (p + n > buf.length) throw new Error("cbor: short");
  };
  const len = (info: number): number => {
    if (info < 24) return info;
    if (info === 24) { need(1); return buf[p++]; }
    if (info === 25) { need(2); const v = buf.readUInt16BE(p); p += 2; return v; }
    if (info === 26) { need(4); const v = buf.readUInt32BE(p); p += 4; return v; }
    if (info === 27) {
      need(8);
      const v = buf.readBigUInt64BE(p);
      p += 8;
      if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("cbor: too large");
      return Number(v);
    }
    throw new Error("cbor: indefinite length");
  };
  const item = (depth: number): Cbor => {
    if (depth > 16) throw new Error("cbor: too deep");
    need(1);
    const b = buf[p++];
    const major = b >> 5;
    const info = b & 31;
    switch (major) {
      case 0: return len(info);
      case 1: return -1 - len(info);
      case 2: { const n = len(info); need(n); const v = buf.subarray(p, p + n); p += n; return Buffer.from(v); }
      case 3: { const n = len(info); need(n); const v = buf.toString("utf8", p, p + n); p += n; return v; }
      case 4: { const n = len(info); if (n > 1000) throw new Error("cbor: long array"); const a: Cbor[] = []; for (let k = 0; k < n; k++) a.push(item(depth + 1)); return a; }
      case 5: { const n = len(info); if (n > 1000) throw new Error("cbor: long map"); const m = new Map<Cbor, Cbor>(); for (let k = 0; k < n; k++) { const key = item(depth + 1); m.set(key, item(depth + 1)); } return m; }
      case 6: len(info); return item(depth + 1);
      case 7:
        if (info === 20) return false;
        if (info === 21) return true;
        if (info === 22) return null;
        if (info === 23) return undefined;
        throw new Error("cbor: unsupported simple value");
      default: throw new Error("cbor: bad major type");
    }
  };
  const value = item(0);
  return { value, end: p };
}

// ---------- Authenticator data ----------

export type AuthData = {
  rpIdHash: Buffer;
  userPresent: boolean;
  userVerified: boolean;
  signCount: number;
  credentialId?: Buffer;
  coseKey?: Map<Cbor, Cbor>;
};

export function parseAuthData(data: Buffer): AuthData {
  if (data.length < 37) throw new Error("authData: short");
  const flags = data[32];
  const out: AuthData = {
    rpIdHash: data.subarray(0, 32),
    userPresent: (flags & 0x01) !== 0,
    userVerified: (flags & 0x04) !== 0,
    signCount: data.readUInt32BE(33),
  };
  if (flags & 0x40) {
    if (data.length < 55) throw new Error("authData: short credential");
    const idLen = data.readUInt16BE(53);
    if (idLen < 16 || idLen > 1023 || data.length < 55 + idLen) throw new Error("authData: bad credential id");
    out.credentialId = data.subarray(55, 55 + idLen);
    const { value } = decodeCbor(data.subarray(55 + idLen));
    if (!(value instanceof Map)) throw new Error("authData: bad key");
    out.coseKey = value;
  }
  return out;
}

/** A COSE key as SPKI (DER, base64) with its algorithm. Only ES256 on P-256 and RS256. */
export function coseToSpki(cose: Map<Cbor, Cbor>): { spki: string; alg: number } {
  const kty = cose.get(1);
  const alg = cose.get(3);
  let key: KeyObject;
  if (kty === 2 && alg === ES256) {
    const x = cose.get(-2);
    const y = cose.get(-3);
    if (cose.get(-1) !== 1 || !Buffer.isBuffer(x) || !Buffer.isBuffer(y) || x.length !== 32 || y.length !== 32) throw new Error("cose: bad EC key");
    key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64url(x), y: b64url(y) }, format: "jwk" });
  } else if (kty === 3 && alg === RS256) {
    const n = cose.get(-1);
    const e = cose.get(-2);
    if (!Buffer.isBuffer(n) || !Buffer.isBuffer(e) || n.length < 256) throw new Error("cose: bad RSA key");
    key = createPublicKey({ key: { kty: "RSA", n: b64url(n), e: b64url(e) }, format: "jwk" });
  } else {
    throw new Error("cose: algorithm not supported");
  }
  return { spki: (key.export({ type: "spki", format: "der" }) as Buffer).toString("base64"), alg };
}

// ---------- Where it may come from ----------

/** The relying party for a host: arbeidmatch.no for the site and its www, else the host itself (local runs). */
export function relyingParty(host: string): { rpId: string; origins: string[] } | null {
  const h = host.toLowerCase().split(":")[0];
  if (h === "arbeidmatch.no" || h === "www.arbeidmatch.no") {
    return { rpId: "arbeidmatch.no", origins: ["https://www.arbeidmatch.no", "https://arbeidmatch.no"] };
  }
  if (h === "localhost" || h === "127.0.0.1") return { rpId: h, origins: [`http://${host.toLowerCase()}`] };
  return null;
}

type ClientData = { type: string; challenge: string; origin: string };

function checkClientData(raw: Buffer, type: string, challenge: string, origins: string[]): void {
  let c: ClientData;
  try {
    c = JSON.parse(raw.toString("utf8")) as ClientData;
  } catch {
    throw new Error("clientData: not json");
  }
  if (c.type !== type) throw new Error("clientData: wrong type");
  const got = Buffer.from(String(c.challenge ?? ""));
  const want = Buffer.from(challenge);
  if (got.length !== want.length || !timingSafeEqual(got, want)) throw new Error("clientData: wrong challenge");
  if (!origins.includes(String(c.origin))) throw new Error("clientData: wrong origin");
}

const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest();

function checkRp(auth: AuthData, rpId: string): void {
  if (!auth.rpIdHash.equals(sha256(rpId))) throw new Error("authData: wrong relying party");
  if (!auth.userPresent) throw new Error("authData: no user presence");
}

// ---------- Registration and sign-in ----------

export type NewPasskey = { credentialId: string; publicKey: string; alg: number; signCount: number };

export function verifyRegistration(input: {
  clientDataJSON: string;
  attestationObject: string;
  challenge: string;
  rpId: string;
  origins: string[];
}): NewPasskey {
  checkClientData(fromB64url(input.clientDataJSON), "webauthn.create", input.challenge, input.origins);
  const { value } = decodeCbor(fromB64url(input.attestationObject));
  if (!(value instanceof Map)) throw new Error("attestation: bad object");
  const authData = value.get("authData");
  if (!Buffer.isBuffer(authData)) throw new Error("attestation: no authData");
  const auth = parseAuthData(authData);
  checkRp(auth, input.rpId);
  if (!auth.credentialId || !auth.coseKey) throw new Error("attestation: no credential");
  const { spki, alg } = coseToSpki(auth.coseKey);
  return { credentialId: b64url(auth.credentialId), publicKey: spki, alg, signCount: auth.signCount };
}

export function verifyAssertion(input: {
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  challenge: string;
  rpId: string;
  origins: string[];
  publicKey: string;
  alg: number;
}): { signCount: number } {
  const clientData = fromB64url(input.clientDataJSON);
  checkClientData(clientData, "webauthn.get", input.challenge, input.origins);
  const authData = fromB64url(input.authenticatorData);
  const auth = parseAuthData(authData);
  checkRp(auth, input.rpId);
  const key = createPublicKey({ key: Buffer.from(input.publicKey, "base64"), format: "der", type: "spki" });
  const signed = Buffer.concat([authData, sha256(clientData)]);
  const sig = fromB64url(input.signature);
  const ok =
    input.alg === ES256
      ? verify("sha256", signed, { key, dsaEncoding: "der" }, sig)
      : input.alg === RS256
        ? verify("sha256", signed, key, sig)
        : false;
  if (!ok) throw new Error("assertion: bad signature");
  return { signCount: auth.signCount };
}

// ---------- The challenge, kept in a signed cookie ----------

export const CHALLENGE_COOKIE = "am_pk";
const CHALLENGE_MS = 5 * 60 * 1000;

export function sealChallenge(secret: string, purpose: "login" | "register", challenge: string, now = Date.now()): string {
  const body = b64url(Buffer.from(JSON.stringify({ c: challenge, p: purpose, e: now + CHALLENGE_MS })));
  return `${body}.${b64url(createHmac("sha256", secret).update(body).digest())}`;
}

export function openChallenge(secret: string, purpose: "login" | "register", sealed: string | undefined, now = Date.now()): string | null {
  if (!sealed || sealed.length > 600) return null;
  const [body, mac] = sealed.split(".");
  if (!body || !mac) return null;
  const want = createHmac("sha256", secret).update(body).digest();
  const got = fromB64url(mac);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const o = JSON.parse(fromB64url(body).toString("utf8")) as { c?: unknown; p?: unknown; e?: unknown };
    if (o.p !== purpose || typeof o.c !== "string" || typeof o.e !== "number" || o.e < now) return null;
    return o.c;
  } catch {
    return null;
  }
}
