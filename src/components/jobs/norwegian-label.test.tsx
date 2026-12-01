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
