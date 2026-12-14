import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined, prefetch: () => undefined }) }));

import { CARD_IMAGE_WIDTHS, cardImageAt, cardImageSrcSet, cardImageWidthFor } from "./card-image";
import { JobCardFrame } from "./OwnJobCard";
import { JobItems } from "./JobItems";
import type { IndexEntry, OwnRow } from "@/lib/market-jobs/job-index";

/** ORDER 1067: a job's picture travels at about the width it is drawn. */
const ROUTE = "https://ats.arbeidmatch.no/api/public/job-card-image/murer-trondheim-am-j-2026-f3f46?v=6-475f&alt=e958";

describe("the picture address at a width", () => {
  it("asks the ATS route for one of the fixed widths, keeping its own query", () => {
    expect(CARD_IMAGE_WIDTHS).toEqual([104, 400, 800]);
    expect(cardImageAt(ROUTE, 400)).toBe(`${ROUTE}&w=400`);
    expect(cardImageAt(`${ROUTE}&w=800`, 104)).toBe(`${ROUTE}&w=104`);
    expect(cardImageAt("/api/public/job-card-image/x", 800)).toBe("/api/public/job-card-image/x?w=800");
  });

  it("leaves every other address exactly as it is", () => {
    const store = "https://x.supabase.co/storage/v1/object/public/ats-branding/social/trade-photos/mechanic.webp";
    expect(cardImageAt(store, 400)).toBe(store);
    expect(cardImageSrcSet(store)).toBeUndefined();
  });

  it("prints a srcset of the allowed widths only", () => {
    expect(cardImageSrcSet(ROUTE, 400)).toBe(`${ROUTE}&w=400 400w, ${ROUTE}&w=800 800w`);
    expect(cardImageSrcSet(ROUTE)).toContain("&w=104 104w");
  });

  it("picks the smallest width that covers the device pixels, never an arbitrary one", () => {
    expect(cardImageWidthFor(52)).toBe(104);
    expect(cardImageWidthFor(390)).toBe(400);
    expect(cardImageWidthFor(390 * 3)).toBe(800);
  });
});

describe("the cards print it", () => {
  const frame = (first: boolean, url = ROUTE) =>
    renderToStaticMarkup(
      <JobCardFrame href="/jobs/x" photo={{ url }} icon={null} eyebrow="Construction" title="Murer" tradeNo={null} place="Trondheim" meta="" counts={null} norwegianRequired={false} footer="" lang="en" share={null} first={first} />,
    );

  it("a card's photo carries srcset and sizes, and stays lazy below the first card", () => {
    const html = frame(false);
    expect(html).toContain(`srcSet="${ROUTE.replace(/&/g, "&amp;")}&amp;w=400 400w, ${ROUTE.replace(/&/g, "&amp;")}&amp;w=800 800w"`);
    expect(html).toContain('sizes="(max-width: 760px) calc(100vw - 40px), 400px"');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain("fetchPriority");
  });

  it("the first card's photo loads at once and first", () => {
    const html = frame(true);
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchPriority="high"');
  });

  it("a photo that is not the ATS route gets no srcset", () => {
    const html = frame(false, "https://x.supabase.co/a.webp");
    expect(html).not.toContain("srcSet");
    expect(html).not.toContain("sizes=");
  });

  it("only the first card of the Cards view is eager", () => {
    const row = (id: string): IndexEntry => ({ kind: "own", job: { id, title: "Murer", image: `${ROUTE}-${id}`, image_kind: "photo", href: `/jobs/${id}` } as unknown as OwnRow });
    const html = renderToStaticMarkup(<JobItems entries={[row("a"), row("b"), row("c")]} view="cards" lang="en" />);
    expect(html.match(/loading="eager"/g)?.length).toBe(1);
    expect(html.match(/loading="lazy"/g)?.length).toBe(2);
  });
});
