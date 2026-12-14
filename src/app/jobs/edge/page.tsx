import { JobsBoard } from "../jobs-board";

export { generateMetadata } from "../page";

/**
 * ORDER 1067 (DO 8): /jobs for a visitor without the staff preview cookie.
 *
 * src/middleware.ts rewrites /jobs here, query included, and marks the answer for
 * the edge: kept five minutes per address and refreshed in the background, so a
 * second visitor within five minutes is served without a render. Still rendered
 * per request when the edge asks (never at build time: the build cannot reach the
 * ATS, the reason is on src/app/jobs/page.tsx), and never with a preview token, so
 * no staff preview can be kept here. A board that could not be read throws, which
 * answers 500, and the edge keeps no 500.
 */
export const dynamic = "force-dynamic";

export default async function JobsEdgePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <JobsBoard params={await searchParams} token={null} cached />;
}
