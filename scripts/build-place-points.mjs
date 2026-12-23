#!/usr/bin/env node
/**
 * ORDER 1284: the places /jobs measures "Distance from the city" with.
 *
 * Source: GeoNames (https://www.geonames.org), cities500 (every populated place
 * with at least 500 people) and admin1CodesASCII, CC BY 4.0, free. Used as a
 * downloaded file, never asked live. Only Norway, Denmark and Sweden are kept.
 *
 *   curl -O https://download.geonames.org/export/dump/cities500.zip && unzip cities500.zip
 *   curl -O https://download.geonames.org/export/dump/admin1CodesASCII.txt
 *   node scripts/build-place-points.mjs cities500.txt admin1CodesASCII.txt 2026-12-23
 *
 * Writes src/lib/market-jobs/place-points.json: { source, date, places: [[name,
 * other names, country, county, lat, lon, population], ...] }. The attribution
 * line stands on /privacy-and-terms.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [citiesFile, admin1File, sourceDate] = process.argv.slice(2);
if (!citiesFile || !admin1File || !/^\d{4}-\d{2}-\d{2}$/.test(sourceDate ?? "")) {
  console.error("usage: node scripts/build-place-points.mjs <cities500.txt> <admin1CodesASCII.txt> <yyyy-mm-dd of the download>");
  process.exit(2);
}

const COUNTRY = { NO: "norway", DK: "denmark", SE: "sweden" };
// The Danish regions as Danes name them; GeoNames gives them in English.
const DK_REGION = { "Capital Region": "Hovedstaden", "Central Jutland": "Midtjylland", "North Denmark": "Nordjylland", Zealand: "Sjælland", "South Denmark": "Syddanmark" };

const counties = new Map();
for (const line of readFileSync(admin1File, "utf8").split("\n")) {
  const [code, name] = line.split("\t");
  if (!code || !name) continue;
  const cc = code.slice(0, 2);
  if (!COUNTRY[cc]) continue;
  counties.set(code, cc === "DK" ? DK_REGION[name] ?? name : name);
}

const LATIN = /^[\p{Script=Latin}\s'.-]+$/u;
const places = [];
for (const line of readFileSync(citiesFile, "utf8").split("\n")) {
  const f = line.split("\t");
  const cc = f[8];
  if (!COUNTRY[cc]) continue;
  const name = f[1];
  const others = [...new Set([f[2], ...(f[3] ?? "").split(",")].map((s) => s.trim()).filter((s) => s && s !== name && s.length <= 40 && LATIN.test(s)))];
  const lat = Math.round(Number(f[4]) * 1e4) / 1e4;
  const lon = Math.round(Number(f[5]) * 1e4) / 1e4;
  const population = Number(f[14]) || 0;
  places.push([name, others, COUNTRY[cc], counties.get(`${cc}.${f[10]}`) ?? null, lat, lon, population]);
}
places.sort((a, b) => b[6] - a[6] || a[0].localeCompare(b[0]));

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/lib/market-jobs/place-points.json");
writeFileSync(out, JSON.stringify({ source: "GeoNames cities500 and admin1CodesASCII, CC BY 4.0, https://www.geonames.org", date: sourceDate, places }) + "\n");
console.log(`${places.length} places written to ${path.relative(process.cwd(), out)}`);
