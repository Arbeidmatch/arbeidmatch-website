/**
 * ORDER 952: the place in the feed for this visit (this tab only). Only a job id and the
 * filter values are kept, in sessionStorage, never about a person. Coming back to Glimt
 * after Apply or a link out opens on that job with those filters.
 */
import { cityParts } from "./feed";

export const PLACE_KEY = "glimt-place";

export type PlaceFilter = { city: string | null; role: string | null; industry: string | null };
export type Place = { jobId: string; filter: PlaceFilter; perPage: number | null };
type PlaceJob = { id: string; city: string | null; title: string; industry: string | null };

const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export function writePlace(place: Place, storage?: Pick<Storage, "setItem">) {
  try {
    (storage ?? window.sessionStorage).setItem(PLACE_KEY, JSON.stringify(place));
  } catch {
    // Without storage the feed simply starts at its first job.
  }
}

/** The kept place, when its job is still in the feed under its filters; otherwise null (the start as today). */
export function readPlace(jobs: readonly PlaceJob[], storage?: Pick<Storage, "getItem">): Place | null {
  try {
    const raw = (storage ?? window.sessionStorage).getItem(PLACE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown>;
    const jobId = text(v?.jobId);
    const f = (v?.filter ?? {}) as Record<string, unknown>;
    const filter: PlaceFilter = { city: text(f.city), role: text(f.role), industry: text(f.industry) };
    if (!jobId) return null;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return null;
    if ((filter.city && !cityParts(job.city).includes(filter.city)) || (filter.role && job.title !== filter.role) || (filter.industry && job.industry !== filter.industry)) return null;
    const perPage = typeof v.perPage === "number" && Number.isFinite(v.perPage) ? v.perPage : null;
    return { jobId, filter, perPage };
  } catch {
    return null;
  }
}
