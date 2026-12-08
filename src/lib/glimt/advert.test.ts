import { describe, expect, it } from "vitest";
import type { PublicJobDetail } from "@/lib/jobs-fetch";
import { glimtAdvertOf } from "./advert";

const job = (over: Partial<PublicJobDetail> = {}): PublicJobDetail => ({ id: "j1", title: "Tiler", public_slug: "tiler-am-j-2026-1", ...over }) as PublicJobDetail;

describe("glimtAdvertOf", () => {
  it("shows nothing for what the advert does not hold", () => {
    expect(glimtAdvertOf(job())).toEqual({ html: null, htmlNo: null, start: null, employment: null, required: [], preferred: [], certificates: [], skills: [] });
  });

  it("carries the advert's own fields as the job page reads them", () => {
    const a = glimtAdvertOf(
      job({
        description_html: "<p>Tiling in new flats.</p>",
        start_date_text: " As soon as possible ",
        employment_type: "fast",
        requirements: [
          { prompt: "Three years as a tiler", required: true },
          { prompt: "Driving licence B", required: false },
          { prompt: "  ", required: true },
        ],
        required_certificates: ["Trade certificate", ""],
        skills_required: ["Wet rooms", " Large format tiles "],
      }),
    );
    expect(a.html).toBe("<p>Tiling in new flats.</p>");
    expect(a.htmlNo).toBeNull();
    expect(a.start).toBe("As soon as possible");
    expect(a.employment).toBe("Permanent");
    expect(a.required).toEqual(["Three years as a tiler"]);
    expect(a.preferred).toEqual(["Driving licence B"]);
    expect(a.certificates).toEqual(["Trade certificate"]);
    expect(a.skills).toEqual(["Wet rooms", "Large format tiles"]);
  });

  it("puts the English half first when the advert carries both languages", () => {
    const a = glimtAdvertOf(job({ description_html: "<h2>Norsk versjon</h2><p>Flislegging.</p><h2>English version</h2><p>Tiling.</p>" }));
    expect(a.html).toBe("<p>Tiling.</p>");
    expect(a.htmlNo).toBe("<p>Flislegging.</p>");
  });
});
