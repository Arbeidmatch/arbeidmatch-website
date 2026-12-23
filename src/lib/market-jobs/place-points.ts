/**
 * ORDER 1284: "Distance from the city" on /jobs.
 *
 * The points come from GeoNames (cities500, Norway, Denmark and Sweden, CC BY 4.0),
 * turned once into place-points.json by scripts/build-place-points.mjs; never
 * asked live. Read on the server only: the browser gets the point of each job's
 * town in the index rows, and the server answers the city search itself.
 *
 * No job has a postcode, so a job's town is looked up by its name. A town that
 * is not in the file has no point: it matches "Only the city" by name and never
 * a distance, and it is counted for the report (unplacedCount).
 */
import data from "./place-points.json";
import { COUNTRIES, slugify, type CountryOption, type JobCountry } from "./filters";

type Row = [name: string, others: string[], country: JobCountry, county: string | null, lat: number, lon: number, population: number];

export type PlacePoint = { name: string; country: JobCountry; county: string | null; lat: number; lon: number; population: number };

export const PLACE_SOURCE = { text: data.source, date: data.date };

/** The attribution line the licence asks for, on /privacy. */
export const PLACE_ATTRIBUTION = `Distances between places on our job list use place data from GeoNames (www.geonames.org), licensed under CC BY 4.0, downloaded ${data.date.split("-").reverse().join(".")}.`;

let byName: Map<string, PlacePoint[]> | null = null;

function index(): Map<string, PlacePoint[]> {
  if (byName) return byName;
  byName = new Map();
  for (const r of data.places as unknown as Row[]) {
    const p: PlacePoint = { name: r[0], country: r[2], county: r[3], lat: r[4], lon: r[5], population: r[6] };
    for (const n of new Set([r[0], ...r[1]].map(slugify))) {
      if (!n) continue;
      const list = byName.get(n);
      if (list) list.push(p);
      else byName.set(n, [p]);
    }
  }
  // Most populous first inside each name, so the first match is the one a person means.
  for (const list of byName.values()) list.sort((a, b) => b.population - a.population);
  return byName;
}

/** The order countries are tried in: the chosen one alone, or Norway first, then Denmark, Sweden. */
function order(country: CountryOption): readonly JobCountry[] {
  return country === "all" ? COUNTRIES : [country];
}

/** "Oslo", "Bergen, Vestland", "Fyresdal, Telemark": the town is the first part. */
function townPart(name: string): string {
  return name.split(/[,(/]| - | og | and /)[0].trim();
}

/** The point of a place name within a country (or Norway first, then Denmark, Sweden); null when it is not in the file. */
export function pointOf(name: string | null | undefined, country: CountryOption = "all"): PlacePoint | null {
  const raw = (name ?? "").trim();
  if (!raw) return null;
  const idx = index();
  for (const key of new Set([slugify(raw), slugify(townPart(raw))])) {
    const found = idx.get(key);
    if (!found) continue;
    for (const c of order(country)) {
      const hit = found.find((p) => p.country === c);
      if (hit) return hit;
    }
  }
  return null;
}

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The city a visitor typed in City, resolved for the distance; null for a county or a name the file does not know. */
export type NearCity = { name: string; county: string | null; lat: number; lon: number };

/** A name that is both a city and a county (Oslo, Stockholm, Uppsala) is the city; a county alone is never one. */
export function cityFor(where: string, country: CountryOption): NearCity | null {
  const p = pointOf(where, country);
  if (!p) return null;
  return { name: p.name, county: p.county, lat: p.lat, lon: p.lon };
}
