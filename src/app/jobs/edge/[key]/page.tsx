import { notFound } from "next/navigation";

import type { Metadata } from "next";

import { JobsBoard, jobsMetadata } from "../../jobs-board";

/**
 * ORDER 1067 (DO 8): /jobs for a visitor without the staff preview cookie.
 *
 * src/middleware.ts rewrites a plain /jobs here (/jobs/edge/list). It is kept as
 * an incremental page: rendered on the first request after a deploy (never at
 * build time: the build cannot reach the ATS, the reason is on
 * src/app/jobs/page.tsx), served from the edge for five minutes, then refreshed
 * in the background, and dropped at once when the ATS revalidates the board tag.
 * A header set by the middleware was tried first and the edge ignored it.
 *
 * Never with a preview token, so no staff preview can be kept here. A board that
 * could not be read throws: the first render answers 500 and nothing is kept, and
 * a failed refresh keeps the last good copy.
 *
 * The market jobs and the pay check are read kept for the same five minutes
 * (EDGE_KEEP_SECONDS), as /jobs/index.json is kept at the edge.
 */
export const revalidate = 300;
export const dynamicParams = true;

/** The list a visitor without a preview sees is the English one (src/app/jobs/jobs-board.tsx). */
export function generateMetadata(): Metadata {
  return jobsMetadata("en");
}

export function generateStaticParams(): { key: string }[] {
  return [];
}

export default async function JobsEdgePage({ params }: { params: Promise<{ key: string }> }) {
  if ((await params).key !== "list") notFound();
  return <JobsBoard params={{}} token={null} cached />;
}
