import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./JobEngagement", () => ({ JobShareButton: () => null }));

import type { PublicJob } from "@/lib/jobs-fetch";
import { JobCard } from "./JobsListing";

/** ORDER 617: our own job says "Norwegian required" only when its advert requires Norwegian. */
const job = { id: "j1", title: "Carpenter", location: "Oslo", public_slug: "carpenter-oslo" } as PublicJob;

describe("the Norwegian required label on our own job card", () => {
  it("is shown in English and Norwegian when the advert requires Norwegian", () => {
    expect(renderToStaticMarkup(<JobCard job={{ ...job, public_requires_norwegian: true }} />)).toContain('<span class="mj-badge navy">Norwegian required</span>');
    expect(renderToStaticMarkup(<JobCard job={{ ...job, public_requires_norwegian: true }} lang="no" />)).toContain("Krever norsk");
  });

  it("is left out when the advert says nothing", () => {
    expect(renderToStaticMarkup(<JobCard job={job} />)).not.toContain("Norwegian required");
    expect(renderToStaticMarkup(<JobCard job={{ ...job, public_requires_norwegian: false }} />)).not.toContain("Norwegian required");
  });
});

/** 6 December 2026: the drawn card, with the job's title written on it, is never cropped as the card's photo. */
describe("the picture on our own job card", () => {
  it("is the photo for a photograph and the trade icon for the drawn card", () => {
    expect(renderToStaticMarkup(<JobCard job={job} />)).toMatch(/<img class="jc-ph"/);
    const card = renderToStaticMarkup(<JobCard job={{ ...job, image_kind: "card" }} />);
    expect(card).not.toMatch(/<img class="jc-ph"/);
    expect(card).toContain('<div class="jc-ph" aria-hidden="true">');
  });
});
