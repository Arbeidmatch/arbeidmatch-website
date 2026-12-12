/**
 * ORDER 713: a title a search result shows whole (60 characters) and a
 * description it does not cut (160). Measured on 3 December 2026: 12 titles
 * and 4 descriptions on the live site ran past those lengths, and Google then
 * cut them where it liked.
 */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;
const BRAND = " | ArbeidMatch";

/** The title as written; without the brand when the brand is what pushes it past 60; at a word when still too long. */
export function fitTitle(title: string): string {
  const t = title.trim();
  if (t.length <= TITLE_MAX) return t;
  const bare = t.endsWith(BRAND) ? t.slice(0, -BRAND.length).trim() : t;
  return bare.length <= TITLE_MAX ? bare : cutAtWord(bare, TITLE_MAX);
}

/** The description as written; else its whole sentences that fit; else cut at a word. */
export function fitDescription(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= DESCRIPTION_MAX) return t;
  const head = t.slice(0, DESCRIPTION_MAX + 1);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (end >= 80) return head.slice(0, end + 1);
  return cutAtWord(t, DESCRIPTION_MAX);
}

function cutAtWord(text: string, max: number): string {
  const head = text.slice(0, max + 1);
  const space = head.lastIndexOf(" ");
  return (space > max / 2 ? head.slice(0, space) : text.slice(0, max)).replace(/[\s,;:(-]+$/, "");
}

/**
 * The advert's own opening, as plain text: the lines before its first blank
 * line or list, without markdown marks. His words, 12 December 2026: a shared
 * job read "Open position for EU/EEA tradespeople..." on every advert, "nu avem
 * un text reprezentativ". The opening says what this job is.
 */
export function advertOpening(description: string | null | undefined): string {
  const lines: string[] = [];
  for (const raw of String(description ?? "").split(/\r?\n/)) {
    const line = raw.replace(/[*_#>`]/g, "").trim();
    if (!line) {
      if (lines.length) break;
      continue;
    }
    if (/^[-\u2022]\s/.test(line) || /:$/.test(line)) break;
    lines.push(line);
  }
  return lines.join(" ").replace(/\s+/g, " ").trim();
}
