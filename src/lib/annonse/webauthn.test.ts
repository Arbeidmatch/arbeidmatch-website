import { createHash, generateKeyPairSync, sign, type KeyObject } from "crypto";
import { describe, expect, it } from "vitest";

import { b64url, openChallenge, relyingParty, sealChallenge, verifyAssertion, verifyRegistration } from "./webauthn";

// A tiny CBOR writer, enough to play the authenticator.
type V = number | string | Buffer | V[] | Map<V, V>;
function enc(v: V): Buffer {
  const head = (major: number, n: number) => {
    if (n < 24) return Buffer.from([(major << 5) | n]);
    if (n < 256) return Buffer.from([(major << 5) | 24, n]);
    const b = Buffer.alloc(3);
    b[0] = (major << 5) | 25;
    b.writeUInt16BE(n, 1);
    return b;
  };
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === "string") return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (Array.isArray(v)) return Buffer.concat([head(4, v.length), ...v.map(enc)]);
  const parts: Buffer[] = [head(5, v.size)];
  for (const [k, x] of v) parts.push(enc(k), enc(x));
  return Buffer.concat(parts);
}

const sha = (s: string | Buffer) => createHash("sha256").update(s).digest();
const RP = "arbeidmatch.no";
const ORIGINS = ["https://www.arbeidmatch.no", "https://arbeidmatch.no"];
const credId = Buffer.alloc(32, 7);

function authData(rpId: string, flags: number, count: number, cred?: { id: Buffer; cose: Buffer }) {
  const c = Buffer.alloc(4);
  c.writeUInt32BE(count);
  const parts: Uint8Array[] = [sha(rpId), Buffer.from([flags]), c];
  if (cred) {
    const len = Buffer.alloc(2);
    len.writeUInt16BE(cred.id.length);
    parts.push(Buffer.alloc(16), len, cred.id, cred.cose);
  }
  return Buffer.concat(parts);
}

function ecCose(pub: KeyObject) {
  const jwk = pub.export({ format: "jwk" }) as { x: string; y: string };
  return enc(new Map<V, V>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, "base64url")], [-3, Buffer.from(jwk.y, "base64url")]]));
}

const clientData = (type: string, challenge: string, origin = "https://www.arbeidmatch.no") =>
  b64url(Buffer.from(JSON.stringify({ type, challenge, origin })));

function register(pub: KeyObject, opts: { challenge?: string; rp?: string; flags?: number } = {}) {
  const ad = authData(opts.rp ?? RP, opts.flags ?? 0x45, 0, { id: credId, cose: ecCose(pub) });
  return {
    clientDataJSON: clientData("webauthn.create", opts.challenge ?? "chal-1"),
    attestationObject: b64url(enc(new Map<V, V>([["fmt", "none"], ["attStmt", new Map()], ["authData", ad]]))),
  };
}

function assertion(priv: KeyObject, opts: { challenge?: string; count?: number; origin?: string } = {}) {
  const cd = clientData("webauthn.get", opts.challenge ?? "chal-2", opts.origin);
  const ad = authData(RP, 0x05, opts.count ?? 1);
  const sig = sign("sha256", Buffer.concat([ad, sha(Buffer.from(cd, "base64url"))]), { key: priv, dsaEncoding: "der" });
  return { clientDataJSON: cd, authenticatorData: b64url(ad), signature: b64url(sig) };
}

describe("passkeys, checked in-house", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });

  it("registers an ES256 passkey and then signs in with it", () => {
    const reg = verifyRegistration({ ...register(publicKey), challenge: "chal-1", rpId: RP, origins: ORIGINS });
    expect(reg.credentialId).toBe(b64url(credId));
    expect(reg.alg).toBe(-7);
    const out = verifyAssertion({ ...assertion(privateKey, { count: 3 }), challenge: "chal-2", rpId: RP, origins: ORIGINS, publicKey: reg.publicKey, alg: reg.alg });
    expect(out.signCount).toBe(3);
  });

  it("refuses another challenge, another site, no user presence and another key", () => {
    expect(() => verifyRegistration({ ...register(publicKey, { challenge: "other" }), challenge: "chal-1", rpId: RP, origins: ORIGINS })).toThrow(/challenge/);
    expect(() => verifyRegistration({ ...register(publicKey, { rp: "evil.example" }), challenge: "chal-1", rpId: RP, origins: ORIGINS })).toThrow(/relying party/);
    expect(() => verifyRegistration({ ...register(publicKey, { flags: 0x44 }), challenge: "chal-1", rpId: RP, origins: ORIGINS })).toThrow(/presence/);
    const reg = verifyRegistration({ ...register(publicKey), challenge: "chal-1", rpId: RP, origins: ORIGINS });
    expect(() => verifyAssertion({ ...assertion(privateKey, { origin: "https://evil.example" }), challenge: "chal-2", rpId: RP, origins: ORIGINS, publicKey: reg.publicKey, alg: reg.alg })).toThrow(/origin/);
    const other = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey;
    expect(() => verifyAssertion({ ...assertion(other), challenge: "chal-2", rpId: RP, origins: ORIGINS, publicKey: reg.publicKey, alg: reg.alg })).toThrow(/signature/);
  });

  it("keeps the challenge in a sealed cookie for five minutes, for one purpose", () => {
    const sealed = sealChallenge("s3cret", "login", "abc", 1000);
    expect(openChallenge("s3cret", "login", sealed, 2000)).toBe("abc");
    expect(openChallenge("s3cret", "register", sealed, 2000)).toBeNull();
    expect(openChallenge("other", "login", sealed, 2000)).toBeNull();
    expect(openChallenge("s3cret", "login", sealed, 1000 + 6 * 60 * 1000)).toBeNull();
    expect(openChallenge("s3cret", "login", sealed.replace(/.$/, "x"), 2000)).toBeNull();
  });

  it("knows the site and its www, and local runs", () => {
    expect(relyingParty("www.arbeidmatch.no")?.rpId).toBe("arbeidmatch.no");
    expect(relyingParty("localhost:3123")?.origins).toEqual(["http://localhost:3123"]);
    expect(relyingParty("evil.example")).toBeNull();
  });
});
