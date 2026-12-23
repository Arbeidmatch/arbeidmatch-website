import { splitJobAdvertLanguages } from "@/lib/job-advert-languages";

/**
 * ORDER 1285, his words of 23 December 2026: "o parte din anunt sa fie vizibila si cealalta sa fie pe view
 * more ca sa vedem daca acceseaza tot anuntul" and "sa nu se poata scana de catre scraper i si ai".
 *
 * The job page's first HTML carries only the opening of the advert: its heading line and first paragraph.
 * The rest, the language choice and the map arrive from /api/job-advert/... on the first press of View more.
 * The structured data (JobPosting) reads the same opening, so nothing the page hides is printed there.
 *
 * Our adverts come from the ATS as sanitised HTML, usually "Norsk versjon" then "English version"
 * (splitJobAdvertLanguages). The ATS writes each half as "<p>Heading line<br />First paragraph</p>", then
 * sections whose heading is the last line of the paragraph before a list ("...<br />Vi ser etter deg som</p><ul>").
 * Its own "How it works" list is dropped: the page shows the steps of its kind in the How it works block.
 */

export type AdvertOpening = { heading: string | null; paragraph: string };

const BR = /<br\s*\/?>/i;

/** The text of a small HTML fragment, entities kept as they are (the ATS sanitised them). */
function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

/** The first `<p>` (or the whole text when the advert has no paragraph), with its index range. */
function firstParagraph(html: string): { inner: string; start: number; end: number } | null {
  const m = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(html);
  if (!m) return null;
  return { inner: m[1], start: m.index, end: m.index + m[0].length };
}

/**
 * The opening of one language half: the heading line (the text before the first line break of the first
 * paragraph, when there is a break and it is short) and the first paragraph's text after it.
 */
export function advertOpening(html: string | null | undefined): AdvertOpening | null {
  const text = String(html ?? "").trim();
  if (!text) return null;
  const p = firstParagraph(text);
  if (!p) {
    const plain = stripTags(text);
    if (!plain) return null;
    // An advert with no paragraph at all: its first sentence only, never the whole body.
    const sentence = /^[\s\S]*?[.!?](\s|$)/.exec(plain)?.[0]?.trim() ?? plain.slice(0, 240);
    return { heading: null, paragraph: sentence };
  }
  const parts = p.inner.split(BR);
  const head = stripTags(parts[0] ?? "");
  const rest = stripTags(parts.slice(1).join(" "));
  if (parts.length > 1 && head && head.length <= 90 && rest) return { heading: head, paragraph: rest };
  return { heading: null, paragraph: stripTags(p.inner) };
}

/** A "How it works" / "Slik gar det til" heading the ATS writes over its own steps. */
const HOW_IT_WORKS = /^(how it works|slik g[aå]r det til|s[aå]nn g[aå]r det til)$/i;

/**
 * The rest of one language half, after the opening: the ATS's trailing heading lines become `<h3>`, and its own
 * How it works list is left out. Returns sanitised HTML from the ATS, reshaped only by tags it already holds.
 */
export function advertRest(html: string | null | undefined): string {
  const text = String(html ?? "").trim();
  if (!text) return "";
  const p = firstParagraph(text);
  let rest = p ? text.slice(p.end) : "";
  if (p) {
    // A first paragraph with more than heading + one line keeps its later lines in the rest.
    const parts = p.inner.split(BR);
    if (parts.length > 2) rest = `<p>${parts.slice(2).join("<br />")}</p>${rest}`;
  }
  // "<p>Sentence.<br />We are looking for someone who</p><ul>" -> "<p>Sentence.</p><h3>We are looking for someone who</h3><ul>"
  rest = rest.replace(/<p\b[^>]*>((?:(?!<\/p>)[\s\S])*?)<br\s*\/?>\s*([^<]{2,80}?)\s*<\/p>(?=\s*<(ul|ol)\b)/gi, (_m, before: string, line: string) => {
    const lead = before.trim() ? `<p>${before}</p>` : "";
    return `${lead}<h3>${line.trim()}</h3>`;
  });
  // A heading-only paragraph right before a list is a heading too.
  rest = rest.replace(/<p\b[^>]*>\s*([^<]{2,80}?)\s*<\/p>(?=\s*<(ul|ol)\b)/gi, (_m, line: string) => `<h3>${line.trim()}</h3>`);
  // The ATS's own How it works steps: the page shows the steps of this job's kind instead.
  rest = rest.replace(/<h[23]\b[^>]*>([^<]*)<\/h[23]>\s*<ol\b[^>]*>[\s\S]*?<\/ol>/gi, (whole, title: string) =>
    HOW_IT_WORKS.test(title.trim()) ? "" : whole,
  );
  // Section headings of the ATS (<h2>We offer</h2>) sit under the advert's own title: one level down.
  rest = rest.replace(/<h2\b([^>]*)>/gi, "<h3$1>").replace(/<\/h2>/gi, "</h3>");
  return rest.trim();
}

/** The opening as plain text, for the structured data and the meta description. */
export function openingText(opening: AdvertOpening | null): string {
  if (!opening) return "";
  return [opening.heading, opening.paragraph].filter(Boolean).join(". ").replace(/\.\.+/g, ".");
}

/**
 * The whole English advert for the structured data (his decision, 23 December 2026: the complete text only for
 * Google): the English half when the advert has two, else the advert itself, exactly as stored and never re-cut.
 * Empty when there is no advert.
 */
export function wholeEnglishAdvert(html: string | null | undefined): string {
  const halves = splitJobAdvertLanguages(html);
  return (halves ? halves.en : (html ?? "")).trim();
}
