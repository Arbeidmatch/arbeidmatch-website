import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ats-request-notify", () => ({ tellAtsAboutRequest: vi.fn(async () => true) }));

import { tellAtsAboutRequest } from "@/lib/ats-request-notify";
import { fileRecruitRequestInRecos, recruitRequestRow } from "./recruitToRecos";

const input = {
  number: "AM-100002",
  recruitRequestId: "11111111-1111-4111-8111-111111111111",
  department: "Bygg og anlegg",
  firm: { name: "TEST Firma AS", orgNumber: "999999999" },
  accountEmail: "Admin@Example.Invalid",
  content: {
    title: "Tømrer",
    places: ["Trondheim", "Oslo"],
    count: 2,
    contact: "Test Person",
    phone: "40000000",
    pay0: "285",
    per: "time",
    req: ["Fagbrev"],
    wlang: ["Norsk", "Engelsk"],
    tasks: "Forskaling og reisverk.",
    type: "Fast stilling",
  },
};

describe("recruitRequestRow", () => {
  it("files the request as RecOS reads the site's own requests", () => {
    const row = recruitRequestRow(input);
    expect(row).toMatchObject({
      company: "TEST Firma AS",
      org_number: "999999999",
      email: "admin@example.invalid",
      full_name: "Test Person",
      phone: "40000000",
      job_summary: "2 x Tømrer, Trondheim",
      hiring_type: "recruitment",
      category: "Construction",
      position: "Tømrer",
      number_of_positions: 2,
      city: "Trondheim",
      salary: "285",
      salary_period: "Per hour",
    });
    const a = row.form_answers as Record<string, string>;
    expect(a.requestFrom).toContain("AM-100002");
    expect(a.jobbosRecruitRequestId).toBe(input.recruitRequestId);
    expect(a.mustHave).toBe("Fagbrev");
    expect(a.workLanguages).toBe("Norsk, Engelsk");
    expect(a.places).toBe("Trondheim, Oslo");
    // Empty answers are left out, never written as blanks.
    expect(Object.values(a).every((v) => v !== "")).toBe(true);
  });

  it("never invents a city, a count or a pay", () => {
    const row = recruitRequestRow({ ...input, department: null, content: { title: "Sveiser" } });
    expect(row).toMatchObject({ city: "", number_of_positions: null, salary: null, salary_period: null, category: "Other", job_summary: "1 x Sveiser" });
  });
});

describe("fileRecruitRequestInRecos", () => {
  const fake = (existing: { id: string } | null) => {
    const inserted: unknown[] = [];
    const client = {
      from: () => ({
        select: () => ({ contains: () => ({ limit: () => ({ maybeSingle: async () => ({ data: existing, error: null }) }) }) }),
        insert: (row: unknown) => {
          inserted.push(row);
          return { select: () => ({ maybeSingle: async () => ({ data: { id: "22222222-2222-4222-8222-222222222222" }, error: null }) }) };
        },
      }),
    };
    return { client, inserted };
  };

  it("files once and tells RecOS", async () => {
    const { client, inserted } = fake(null);
    const id = await fileRecruitRequestInRecos(client as never, input);
    expect(id).toBe("22222222-2222-4222-8222-222222222222");
    expect(inserted).toHaveLength(1);
    expect(tellAtsAboutRequest).toHaveBeenCalledWith(id);
  });

  it("a repeated send finds the row it already made", async () => {
    const { client, inserted } = fake({ id: "33333333-3333-4333-8333-333333333333" });
    expect(await fileRecruitRequestInRecos(client as never, input)).toBe("33333333-3333-4333-8333-333333333333");
    expect(inserted).toHaveLength(0);
  });
});
