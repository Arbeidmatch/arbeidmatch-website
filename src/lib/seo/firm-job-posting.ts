import { applyWays, firmAdvertPath, pictureUrl, requirementPills, type FirmAdvert, type FirmAdvertContent } from "@/lib/firm-adverts/board";
import { SITE, amount, dayOf, earliest, norwayPlace, osloEndOfDay, placeOf } from "@/lib/seo/job-posting-shared";

/**
 * A firm's own advert (/jobb/<slug>) as JobPosting (Google for Jobs, owner's yes of 23 December 2026).
 *
 * The firm is named on the page, so it is named here too. Every value is the
 * form's own answer; a missing one is left out, never filled in. The
 * description is the advert's sections as the page prints them, in full.
 * No posting without a way to apply at the firm (Google refuses postings with
 * no way to apply) or without a publication day and a place.
 */
export function firmJobPosting(a: FirmAdvert): Record<string, unknown> | null {
  const c = a.content;
  const title = clean(c.title);
  const posted = dayOf(a.publishedAt);
  const places = placesOf(c);
  const description = descriptionOf(c);
  if (!title || !a.firm || !posted || places.length === 0 || !description || applyWays(c).length === 0) return null;

  const url = `${SITE}${firmAdvertPath(a.slug)}`;
  const posting: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "@id": `${url}#job`,
    title,
    url,
    description,
    datePosted: posted,
    hiringOrganization: {
      "@type": "Organization",
      name: a.firm,
      ...(a.homepage && /^https?:\/\//i.test(a.homepage) ? { sameAs: a.homepage } : {}),
      ...(c.logoPath ? { logo: pictureUrl(a.slug, "logo") } : {}),
    },
    jobLocation: places.length === 1 ? places[0] : places,
    // directApply left out: whether applying at the firm takes one step is the firm's, not known here.
  };
  if (c.photoPath) posting.image = pictureUrl(a.slug, "photo");

  // The expiry: the firm's own deadline day when it set one, never later than the day the advert comes down.
  const deadline = c.deadline === "Dato" ? osloEndOfDay(c.deadlineDate) : null;
  const validThrough = earliest(deadline, a.liveUntil && !Number.isNaN(Date.parse(a.liveUntil)) ? new Date(a.liveUntil).toISOString() : null);
  if (validThrough) posting.validThrough = validThrough;

  const types = employmentTypesOf(c);
  if (types.length) posting.employmentType = types.length === 1 ? types[0] : types;
  const salary = salaryOf(c);
  if (salary) posting.baseSalary = salary;
  const count = typeof c.count === "number" && c.count > 0 ? c.count : null;
  if (count) posting.totalJobOpenings = count;
  return posting;
}

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Each work place the form names; the street and postcode only when there is one place. */
function placesOf(c: FirmAdvertContent): Record<string, unknown>[] {
  const named = (c.places ?? []).map((p) => (typeof p === "string" ? p : clean(p?.name))).map((p) => p.trim()).filter(Boolean);
  const list = named.length ? named : clean(c.city) ? [clean(c.city)] : [];
  const one = list.length === 1;
  const postcode = clean(c.postcode);
  const street = clean(c.street);
  return list
    .map((p) =>
      norwayPlace({
        ...placeOf(p),
        ...(one && /^\d{4}$/.test(postcode) ? { postalCode: postcode } : {}),
        ...(one && street ? { streetAddress: street } : {}),
      }),
    )
    .filter((p): p is Record<string, unknown> => p !== null);
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function paragraphs(value: unknown): string {
  return clean(value)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** The advert's sections under the headings the page prints (src/app/jobb/[slug]/page.tsx). */
export function descriptionOf(c: FirmAdvertContent): string {
  const benefits = (c.ben ?? []).filter((x) => x && x !== "Annet");
  const reqs = requirementPills(c);
  const list = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : "");
  const sections: Array<[string, string]> = [
    ["Om jobben", paragraphs(c.desc)],
    ["Arbeidsoppgaver", paragraphs(c.tasks)],
    ["Hvem vi ser etter", paragraphs(c.who)],
    ["Arbeidsgiveren tilbyr", paragraphs(c.offer) + list(benefits)],
    ["Krav", list(reqs)],
    ["Om bedriften", paragraphs(c.about)],
  ];
  return sections
    .filter(([, body]) => body)
    .map(([heading, body]) => `<h2>${heading}</h2>${body}`)
    .join("");
}

/**
 * Google's employment words from the form's answers (src/lib/annonse/ai/form.ts):
 * Heltid and Deltid say the extent; Vikariat, Engasjement, Prosjekt, Sesong and
 * Feriejobb are temporary. "Fast stilling" alone says nothing about the hours,
 * and Lærling and Trainee have no word of Google's, so they add nothing.
 */
export function employmentTypesOf(c: FirmAdvertContent): string[] {
  const out: string[] = [];
  const type = clean(c.type).toLowerCase();
  if (["vikariat", "engasjement", "prosjekt", "sesong", "feriejobb"].includes(type)) out.push("TEMPORARY");
  const extent = clean(c.extent).toLowerCase();
  if (extent === "heltid") out.push("FULL_TIME");
  else if (extent === "deltid") out.push("PART_TIME");
  return out;
}

/** The unit the form wrote after the pay ("time", "måned", "år"); none when it wrote none. */
function unitOf(per: unknown): string | null {
  const p = clean(per).toLowerCase();
  if (!p) return null;
  if (/^(time|timen|hour)/.test(p)) return "HOUR";
  if (/^(dag|day)/.test(p)) return "DAY";
  if (/^(uke|week)/.test(p)) return "WEEK";
  if (/^(m[aå]ned|mnd|month)/.test(p)) return "MONTH";
  if (/^([aå]r|year)/.test(p)) return "YEAR";
  return null;
}

/** The pay as the form states it, the same reading as payText; null when it states none or no unit. */
export function salaryOf(c: FirmAdvertContent): Record<string, unknown> | null {
  const unit = unitOf(c.per);
  if (!unit) return null;
  const money = (value: Record<string, unknown>) => ({
    "@type": "MonetaryAmount",
    currency: "NOK",
    value: { "@type": "QuantitativeValue", unitText: unit, ...value },
  });
  if (c.payKind === "Fast lønn") {
    const fixed = amount(c.pay0);
    return fixed ? money({ value: fixed }) : null;
  }
  const min = amount(c.pay1);
  const max = amount(c.pay2);
  // A range needs both ends (Google's baseSalary rules); one end alone is not an exact figure.
  if (min && max) return money(min === max ? { value: min } : { minValue: Math.min(min, max), maxValue: Math.max(min, max) });
  return null;
}
