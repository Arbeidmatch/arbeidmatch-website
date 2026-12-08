"use server";

/**
 * One advert's full record for Glimt's Details screen, asked for when the
 * person opens Details and not before: the feed stays as light as the list it
 * is made from, and one job is read only when somebody wants to read it. It is
 * the same public record the job page reads (fetchPublicJob), nothing more.
 */

import { fetchPublicJob } from "@/lib/jobs-fetch";
import { glimtAdvertOf } from "./advert";
import type { GlimtAdvert } from "./feed";

/** One path segment of a sane length; fetchPublicJob encodes it. Anything else is not asked for. */
const SLUG = /^[^\s/?#\\]{1,200}$/;

export async function loadGlimtAdvert(slug: string): Promise<GlimtAdvert | null> {
  if (typeof slug !== "string" || !SLUG.test(slug)) return null;
  const job = await fetchPublicJob(slug);
  return job ? glimtAdvertOf(job) : null;
}
