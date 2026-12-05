import { describe, expect, it } from "vitest";

import { addressLine, alertsWords, freeAlertsFrom, isProfileToken, orgNumberNo, ownLink, profileFrom } from "./profile";

const answer = {
  me: { email: "kari@eksempelbygg.example", contact_id: "00000000-0000-4000-8000-0000000000d1" },
  company: { name: "Eksempel Bygg AS", org_number: "912345678", address: "Eksempelveien 1", postal_code: "7030", city: "Trondheim", billing_same_as_address: true, invoice_ehf: false },
  contacts: [{ id: "00000000-0000-4000-8000-0000000000d1", full_name: "Kari Eksempel", role: "Daglig leder", email: "kari@eksempelbygg.example", phone: null, mine: true }],
  alerts: { plan: { status: "free", until: "2027-04-30", nextInvoiceOn: "2027-05-01", cancelled: false, freeOnly: false, periodPrice: 6800, billing: "yearly", offer_url: "https://ats.arbeidmatch.no/offer/abc" }, free_until: null, projects_url: "https://www.arbeidmatch.no/prosjekter/00000000-0000-4000-8000-000000000001" },
  offers: [{ number: "AM-P-2026-001", title: "Tilbud prosjektvarsler", state: "Signert", open: false, sent_at: "2026-09-30T08:00:00Z", url: "https://ats.arbeidmatch.no/offer/abc" }],
  documents: [{ title: "Tilbud prosjektvarsler AM-P-2026-001", signed_at: "2026-10-02T09:14:00Z", pdf_url: "https://evil.example/steal" }],
};

describe("Min side: the ATS's answer, read defensively", () => {
  it("takes a page as it is sent", () => {
    const p = profileFrom(answer);
    expect(p?.company.name).toBe("Eksempel Bygg AS");
    expect(p?.contacts[0].mine).toBe(true);
    expect(p?.alerts?.plan?.periodPrice).toBe(6800);
    // Missing text fields are empty strings, not the word undefined on a page.
    expect(p?.company.phone).toBe("");
  });

  it("is not a page without a company", () => {
    expect(profileFrom({ me: {}, contacts: [] })).toBeNull();
    expect(profileFrom(null)).toBeNull();
    expect(profileFrom({ error: "Lenken er ikke gyldig lenger." })).toBeNull();
  });

  it("shows a link only when it leads to one of our own sites", () => {
    const p = profileFrom(answer);
    expect(p?.offers[0].url).toBe("https://ats.arbeidmatch.no/offer/abc");
    expect(p?.documents[0].pdf_url).toBeNull();
    expect(ownLink("http://ats.arbeidmatch.no/offer/abc")).toBeNull();
    expect(ownLink("javascript:alert(1)")).toBeNull();
    expect(ownLink("https://ats.arbeidmatch.no.evil.example/x")).toBeNull();
    expect(ownLink("/prosjekter/00000000-0000-4000-8000-000000000001")).toBe("/prosjekter/00000000-0000-4000-8000-000000000001");
  });

  it("knows a key from anything that could change a path", () => {
    expect(isProfileToken("00000000-0000-4000-8000-0000000000a1")).toBe(true);
    expect(isProfileToken("../admin")).toBe(false);
    expect(isProfileToken("")).toBe(false);
  });
});

describe("Min side: the words on the page", () => {
  it("says where the project alerts stand", () => {
    expect(alertsWords(null).title).toBe("Ingen prosjektvarsler ennå");
    const free = alertsWords(profileFrom(answer)!.alerts);
    expect(free.title).toBe("Gratis til 30. april 2027");
    expect(free.text).toContain("kr 6 800 per år");
    expect(free.text).toContain("første faktura 1. mai 2027");
    const cancelled = alertsWords({ plan: { ...profileFrom(answer)!.alerts!.plan!, status: "paid", until: "2028-04-30", cancelled: true }, free_until: null, projects_url: null, projects: [] });
    expect(cancelled.title).toBe("Abonnementet avsluttes 30. april 2028");
  });

  it("offers free alerts to a firm we worked with, and only whole months between 1 and 36 (ORDER 50)", () => {
    expect(alertsWords(null, 7).title).toBe("Gratis prosjektvarsler i 7 måneder");
    expect(alertsWords(null, 1).title).toBe("Gratis prosjektvarsler i 1 måned");
    expect(freeAlertsFrom({ months: 7 })).toEqual({ months: 7 });
    expect(freeAlertsFrom({ months: 0 })).toBeNull();
    expect(freeAlertsFrom({ months: 40 })).toBeNull();
    expect(freeAlertsFrom(null)).toBeNull();
  });

  it("never names where the projects come from", () => {
    for (const a of [null, profileFrom(answer)!.alerts, { plan: null, free_until: "2027-01-31", projects_url: null, projects: [] }]) {
      const w = alertsWords(a);
      expect(`${w.title} ${w.text}`.toLowerCase()).not.toContain("doffin");
    }
  });

  it("prints a number and an address as a Norwegian reads them", () => {
    expect(orgNumberNo("912345678")).toBe("912 345 678");
    expect(addressLine("Eksempelveien 1", "7030", "Trondheim")).toBe("Eksempelveien 1, 7030 Trondheim");
    expect(addressLine("", "", "")).toBe("");
  });
});

describe("Min side: one section at a time", () => {
  it("has fourteen sections in two groups, Bestillinger (ORDER 773, only with orders), Annonser (ORDER 276, only with adverts) then Prosjektvarsler first (ORDER 273), each with a name and a line that says what it is", async () => {
    const { SECTIONS, SECTION_GROUPS } = await import("./profile");
    expect(SECTIONS.map((s) => s.key)).toEqual(["bestillinger", "annonser", "varsler", "ansetter", "tilbud", "kandidater", "timelister", "meldinger", "fakturaer", "firma", "fakturaopplysninger", "kontakter", "dokumenter", "innlogging"]);
    expect(SECTION_GROUPS.map((g) => g.key)).toEqual(["samarbeidet", "firmaet"]);
    for (const s of SECTIONS) {
      expect(s.label.length).toBeGreaterThan(2);
      expect(s.about.endsWith(".")).toBe(true);
      expect(SECTION_GROUPS.some((g) => g.key === s.group)).toBe(true);
    }
    // Where invoices are sent and the invoices themselves are two different names.
    expect(new Set(SECTIONS.map((s) => s.label)).size).toBe(SECTIONS.length);
  });

  it("opens the section the address asks for, and leaves a dialog's hash alone", async () => {
    const { sectionFromHash } = await import("./profile");
    expect(sectionFromHash("#fakturaer")).toBe("fakturaer");
    expect(sectionFromHash("#faktura")).toBe("fakturaopplysninger");
    expect(sectionFromHash("#logg-inn")).toBeNull();
    expect(sectionFromHash("")).toBeNull();
  });

  it("says where each section stands in a few words", async () => {
    const { sectionHint } = await import("./profile");
    const p = profileFrom(answer)!;
    expect(sectionHint("firma", p)).toBe("Trondheim");
    expect(sectionHint("fakturaopplysninger", p)).toBe("Ikke oppgitt");
    expect(sectionHint("kontakter", p)).toBe("1 person");
    expect(sectionHint("varsler", p)).toBe("Gratis");
    expect(sectionHint("tilbud", p)).toBe("Ingen venter på svar");
    expect(sectionHint("dokumenter", p)).toBe("1 dokument");
    // An ATS that sends none of the three newer things gives empty sections, not a broken page.
    expect(sectionHint("timelister", p)).toBe("Ingen ennå");
    expect(sectionHint("kandidater", p)).toBe("Ingen ennå");
    expect(sectionHint("fakturaer", p)).toBe("For fakturaadressen");
  });

  it("keeps an invoice's PDF grant only when it has the shape the ATS mints, otherwise draws no link (ORDER 284)", () => {
    const grant = `${"1abc2d"}.${"a".repeat(40)}`;
    const p = profileFrom({
      ...answer,
      invoices: {
        allowed: true,
        pdf_requires_sign_in: false,
        rows: [
          { id: 1, number: "1", amount: 1, outstanding: 0, state: "Betalt", state_key: "paid", pdf_grant: grant },
          { id: 2, number: "2", amount: 1, outstanding: 0, state: "Betalt", state_key: "paid", pdf_grant: "../x?y" },
          { id: 3, number: "3", amount: 1, outstanding: 0, state: "Betalt", state_key: "paid" },
        ],
      },
    })!;
    expect(p.invoices.rows.map((r) => r.pdf_grant)).toEqual([grant, null, null]);
  });

  it("reads timesheets, invoices and candidates, and counts what waits", async () => {
    const { sectionHint, kronerNo } = await import("./profile");
    const p = profileFrom({
      ...answer,
      timesheets: { waiting: [{ title: "Timeliste uke 40", sent_at: "2026-09-29T08:00:00Z", url: "https://ats.arbeidmatch.no/timeliste/abc" }], signed: [] },
      invoices: { allowed: true, rows: [{ id: 101, number: "1042", date: "2026-09-01", due: "2026-09-15", amount: 12500, outstanding: 12500, state: "Forfalt", state_key: "overdue" }, { id: "x" }] },
      candidates: [{ title: "Tømrere til Eksempelprosjektet", sent_at: "2026-09-20T08:00:00Z", state: "Venter på svar", url: "https://evil.example/x" }],
    })!;
    expect(sectionHint("timelister", p)).toBe("1 venter på signatur");
    expect(p.invoices.rows.length).toBe(1);
    expect(sectionHint("fakturaer", p)).toBe("1 ubetalt");
    expect(sectionHint("kandidater", p)).toBe("1 presentasjon");
    expect(p.candidates[0].url).toBeNull();
    expect(kronerNo(12500)).toBe("kr 12 500,00");
  });

  it("lists the alert projects it is sent, and keeps only safe links (12 October 2026)", () => {
    const withProjects = {
      ...answer,
      alerts: {
        ...(answer as { alerts: Record<string, unknown> }).alerts,
        projects: [
          { id: "p1", title: "Skole", stage: "tender", regions: ["NO060"], domains: ["buildings"], documents_url: "https://kgv.invalid/x", winners: [] },
          { id: "p2", title: "Vei", stage: "awarded", regions: [], domains: [], documents_url: "javascript:alert(1)", winners: ["Bygg AS"] },
          { id: "p3", title: "Avlyst", stage: "cancelled" },
          { title: "uten id", stage: "planned" },
        ],
      },
    };
    const projects = profileFrom(withProjects)!.alerts!.projects;
    expect(projects.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(projects[0].documents_url).toBe("https://kgv.invalid/x");
    expect(projects[1].documents_url).toBeNull();
    expect(projects[1].winners).toEqual(["Bygg AS"]);
    expect(profileFrom(answer)!.alerts!.projects).toEqual([]);
  });
});

describe("What's new on Min side (U1b)", () => {
  const base = { me: { email: "a@example.test", contact_id: null }, company: { name: "Firma AS" } };
  it("keeps only well-formed items and links of our own", () => {
    const p = profileFrom({
      ...base,
      whats_new: [
        { id: "2026-10-12-min-side-projects", title: "Prosjektene", detail: "Nå i Min side", variants: ["Velg fylke", 3], link: "https://evil.example/x" },
        { id: "../../etc", title: "x" },
      ],
    });
    expect(p?.whats_new).toEqual([{ id: "2026-10-12-min-side-projects", title: "Prosjektene", detail: "Nå i Min side", variants: ["Velg fylke"], link: null }]);
  });
  it("reads none from an older ATS", () => {
    expect(profileFrom(base)?.whats_new).toEqual([]);
  });
});

describe("Min side: Meldinger (ORDER 236)", () => {
  const base = { me: { email: "a@example.test", contact_id: null }, company: { name: "Firma AS" } };
  const message = (o: Record<string, unknown> = {}) => ({
    id: "00000000-0000-4000-8000-0000000000a1",
    subject: "Kandidater til dere",
    text: "Hei. Her er tre kandidater.",
    links: [{ label: "Se kandidatene", href: "https://ats.arbeidmatch.no/p/abc" }, { label: "Bad", href: "https://evil.example/x" }],
    created_at: "2026-11-07T09:00:00Z",
    read_at: null,
    ...o,
  });

  it("shows the whole message with its own buttons only, newest first as sent, unread until opened", async () => {
    const { unreadMessages } = await import("./profile");
    const p = profileFrom({ ...base, messages: [message(), message({ id: "00000000-0000-4000-8000-0000000000a2", read_at: "2026-11-07T10:00:00Z" }), { id: "x" }] });
    expect(p?.messages).toHaveLength(2);
    expect(p?.messages[0].text).toBe("Hei. Her er tre kandidater.");
    expect(p?.messages[0].links).toEqual([{ label: "Se kandidatene", href: "https://ats.arbeidmatch.no/p/abc" }]);
    expect(unreadMessages(p!)).toBe(1);
  });

  it("reads none from an older ATS", () => {
    expect(profileFrom(base)?.messages).toEqual([]);
  });

  it("passes on only one message id or all", async () => {
    const { messageReadRequest } = await import("./profile");
    expect(messageReadRequest({ all: true })).toEqual({ action: "message_read", all: true });
    expect(messageReadRequest({ id: "00000000-0000-4000-8000-0000000000a1" })).toEqual({ action: "message_read", id: "00000000-0000-4000-8000-0000000000a1" });
    expect(messageReadRequest({ id: "../x" })).toBeNull();
    expect(messageReadRequest({})).toBeNull();
  });
});
