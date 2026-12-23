#!/usr/bin/env node
// gitleaks on arbeidmatch.no (ORDER 1294): the same pinned binary and the same way of running
// it as in RecOS (ats-recruitment scripts/gitleaks.mjs), on what is about to be committed or
// pushed. A finding names the file, line and rule; the value is always REDACTED.
//
//   node scripts/gitleaks.mjs --staged          the staged diff only (the pre-commit hook)
//   node scripts/gitleaks.mjs --range <rev>     the commits in <rev>..HEAD (CI)
//   node scripts/gitleaks.mjs --history         every commit (the one-time history scan)
//
// The binary is pinned: one version, the sha256 of the release archive from the project's
// own checksums file and the sha256 of the binary inside it. It is fetched once into the
// user's cache (never into the repository), checked against both, and checked again before
// every run, so a changed byte refuses. gitleaks itself makes no network call: it reads git
// and the two files in scripts/gitleaks/. Findings are printed redacted.
//
// A false positive is silenced by a reasoned line in scripts/gitleaks/gitleaks.toml (or its
// fingerprint, with the reason, in scripts/gitleaks/.gitleaksignore), never by skipping the
// hook. A platform with no pinned binary, or a first fetch that cannot reach the release,
// says so and does not stop the commit; CI runs the same check on every push.

import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const VERSION = "8.30.1";
// From https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_checksums.txt
// (archive) and from the binary extracted out of the verified archive on 26 Nov 2026.
export const PINNED = {
  "win32-x64": { asset: `gitleaks_${VERSION}_windows_x64.zip`, archive: "d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e", bin: "gitleaks.exe", binary: "17157e2ee8b76fc8b1d8bee607a250e34b8a8023c8bc81822d4b5ee4d78fcb7c" },
  "linux-x64": { asset: `gitleaks_${VERSION}_linux_x64.tar.gz`, archive: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb", bin: "gitleaks", binary: "88f91962aa2f93ac6ab281d553b9e125f5197bbbce38f9f2437f7299c32e5509" },
};

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_DIR = path.join(ROOT, "scripts", "gitleaks");
const CACHE = path.join(os.homedir(), ".cache", "ats-gitleaks", VERSION);

export const sha256 = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

/**
 * The arguments gitleaks runs with for one mode; always fully redacted (--redact=100), always
 * our config and ignore file, never a report file (ORDER 1294). -v prints each finding with its
 * file, line and rule, the value already replaced by REDACTED.
 */
export function gitleaksArgs(mode, rev = "origin/main") {
  const common = ["--no-banner", "--redact=100", "-v", "--exit-code", "1", "-c", path.join(CONFIG_DIR, "gitleaks.toml"), "-i", CONFIG_DIR];
  if (mode === "staged") return ["git", "--pre-commit", "--staged", ...common, "."];
  if (mode === "range") {
    if (!/^[\w./@^~-]+$/.test(rev)) throw new Error(`Not a revision: ${rev}`);
    return ["git", `--log-opts=${rev}..HEAD`, ...common, "."];
  }
  if (mode === "history") return ["git", ...common, "."];
  throw new Error(`Unknown mode: ${mode}`);
}

/** The environment a scanner runs in: the parent's, minus anything that looks like a secret (ORDER 1294). */
export function scrubbedEnv(env = process.env) {
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    if (/KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|SUPABASE|DATABASE_URL|COOKIE|AUTH/i.test(k)) continue;
    out[k] = v;
  }
  return out;
}

async function fetchVerified(pin) {
  fs.mkdirSync(CACHE, { recursive: true });
  const archive = path.join(CACHE, pin.asset);
  if (!fs.existsSync(archive) || sha256(archive) !== pin.archive) {
    const res = await fetch(`https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${pin.asset}`, { redirect: "follow", signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`release download answered ${res.status}`);
    fs.writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
  }
  const got = sha256(archive);
  if (got !== pin.archive) {
    fs.rmSync(archive, { force: true });
    throw Object.assign(new Error(`the downloaded ${pin.asset} has sha256 ${got}, not the pinned ${pin.archive}`), { tampered: true });
  }
  // Windows' own tar (bsdtar) opens a zip; Git Bash's GNU tar does not, so name it.
  const tar = process.platform === "win32" ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  execFileSync(tar, ["-xf", archive, "-C", CACHE, pin.bin], { stdio: "ignore", windowsHide: true });
}

/** The verified binary's path, fetching it the first time; null with a reason when this machine has none. */
export async function ensureBinary() {
  const pin = PINNED[`${process.platform}-${process.arch}`];
  if (!pin) return { bin: null, why: `no pinned gitleaks for ${process.platform}-${process.arch}` };
  const bin = path.join(CACHE, pin.bin);
  if (!fs.existsSync(bin)) {
    try { await fetchVerified(pin); } catch (e) {
      if (e.tampered) throw e;
      return { bin: null, why: `gitleaks ${VERSION} could not be fetched (${e.message})` };
    }
  }
  const got = sha256(bin);
  if (got !== pin.binary) {
    fs.rmSync(bin, { force: true });
    throw Object.assign(new Error(`the cached gitleaks has sha256 ${got}, not the pinned ${pin.binary}; it was removed`), { tampered: true });
  }
  return { bin, why: null };
}

async function main() {
  const argv = process.argv.slice(2);
  const mode = argv.includes("--staged") ? "staged" : argv.includes("--range") ? "range" : argv.includes("--history") ? "history" : null;
  if (!mode) {
    process.stderr.write("usage: node scripts/gitleaks.mjs --staged | --range <rev> | --history\n");
    process.exit(64);
  }
  let found;
  try { found = await ensureBinary(); } catch (e) {
    process.stderr.write(`gitleaks refused: ${e.message}\n`);
    process.exit(1);
  }
  if (!found.bin) {
    process.stdout.write(`gitleaks skipped: ${found.why}. CI runs the same check on the push.\n`);
    process.exit(0);
  }
  const rev = mode === "range" ? argv[argv.indexOf("--range") + 1] ?? "origin/main" : undefined;
  const run = spawnSync(found.bin, gitleaksArgs(mode, rev), { cwd: process.cwd(), stdio: "inherit", windowsHide: true, env: scrubbedEnv() });
  if (run.status === 0) process.exit(0);
  process.stderr.write(
    run.status === 1
      ? "\ngitleaks found a secret in what is being committed (shown redacted above). Take it out and rotate it if it was real. A false positive gets a reasoned line in scripts/gitleaks/gitleaks.toml, never --no-verify.\n"
      : `\ngitleaks stopped with status ${run.status}.\n`,
  );
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
