import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GlimtDetails, GlimtPublicDetails } from "@/components/glimt/GlimtFeed";
import type { GlimtJob, GlimtPayFacts } from "@/lib/glimt/feed";

const job = {
  id: "j1",
  slug: "carpenter-oslo",
  href: "/jobs/carpenter-oslo",
  title: "Carpenter",
  role: "Carpenter",
  roleKey: "carpenter",
  industry: "Construction",
  pay: "",
  hourly: null,
  city: "Oslo",
  country: "NO",
  employer: "Test",
  facts: [],
  photo: "/x.png",
  views: 7,
  likes: 3,
  shares: 2,
  posted: null,
  reference: null,
  housing: null,
  rotation: null,
  contract: null,
  engagement: null,
  needs: [],
  video: null,
  videoLink: null,
  fit: null,
  shift: null,
  hours: null,
  travel: null,
  tradeNo: null,
  norwegianRequired: false,
  certificate: "Trade certificate",
  nextStep: "",
  advert: { id: "M-1", trade: "Carpenter", place: "Oslo", tone: "building" },
} as unknown as GlimtJob;

const noop = () => {};

function counters(html: string) {
  const rail = html.slice(html.indexOf('class="gl-drail"'));
  return [...rail.matchAll(/<small>([^<]*)<\/small>/g)].map((m) => m[1]);
}

describe("ORDER 1041: phone Details counters", () => {
  it("GlimtDetails prints the views, likes and shares it is given, not job.views", () => {
    const html = renderToStaticMarkup(
      <GlimtDetails job={job} pay={{} as GlimtPayFacts} check={null} onBack={noop} onSave={noop} liked={false} likes={4} views={8} shares={5} onLike={noop} onShared={noop} />,
    );
    expect(counters(html).slice(0, 3)).toEqual(["8", "4", "5"]);
  });

  it("GlimtPublicDetails prints the views, likes and shares it is given, not job.views", () => {
    const html = renderToStaticMarkup(
      <GlimtPublicDetails job={job} advert={undefined} check={null} onBack={noop} onSave={noop} saved={false} liked={false} likes={4} views={8} shares={5} onLike={noop} onShared={noop} />,
    );
    expect(counters(html).slice(0, 3)).toEqual(["8", "4", "5"]);
  });
});
