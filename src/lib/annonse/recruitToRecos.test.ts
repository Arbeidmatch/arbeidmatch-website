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
  function fake(existing: string | null = null, fail = false) {
    let saved = existing;
    const writes: unknown[] = [];
    const client = {
      from: () => ({
        select: () => ({ contains: () => ({ limit: () => ({
          maybeSingle: async () => ({ data: saved ? { id: saved } : null, error: null }),
        }) }) }),
        insert: (row: { id: string }) => ({ select: () => ({
          maybeSingle: async () => {
            if (fail) return { data: null, error: { code: "23505" } };
            if (saved) return { data: null, error: { code: "23505" } };
            saved = row.id;
            writes.push(row);
            return { data: { id: saved }, error: null };
          },
        }) }),
      }),
    };
    return { client: client as never, writes };
  }

  it("admits one writer and signals once when two submissions race", async () => {
    vi.mocked(tellAtsAboutRequest).mockClear();
    const { client, writes } = fake();
    const results = await Promise.all([fileRecruitRequestInRecos(client, input), fileRecruitRequestInRecos(client, input)]);
    expect(results.map((r) => r.created).sort()).toEqual([false, true]);
    expect(writes).toEqual([{ ...recruitRequestRow(input), id: input.recruitRequestId }]);
    expect(tellAtsAboutRequest).toHaveBeenCalledExactlyOnceWith(input.recruitRequestId);
  });

  it("finds a previously filed request with a legacy id", async () => {
    const id = "33333333-3333-4333-8333-333333333333";
    const { client, writes } = fake(id);
    expect(await fileRecruitRequestInRecos(client, input)).toEqual({ id, created: false });
    expect(writes).toHaveLength(0);
  });

  it("does not mistake an unrelated unique conflict for a receipt", async () => {
    await expect(fileRecruitRequestInRecos(fake(null, true).client, input)).rejects.toMatchObject({ code: "23505" });
  });
});
