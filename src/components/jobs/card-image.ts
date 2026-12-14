/**
 * ORDER 1067: a job's picture at the size it is drawn.
 *
 * The ATS picture route (/api/public/job-card-image/<slug>) answers ?w= with
 * one of a small fixed set of widths, scaled from the same marked picture.
 * Measured on 14 December 2026: ten cards on /jobs at 390 downloaded about
 * 1 MB of 900 to 1200 px originals for boxes 350 px wide. Any other address
 * (a market job's photo, a trade photo in storage) is left exactly as it is.
 */
export const CARD_IMAGE_WIDTHS = [104, 400, 800] as const;

const ROUTE = /\/api\/public\/job-card-image\//;

export function isCardImageRoute(url: string): boolean {
  return ROUTE.test(url);
}

/** The picture at `width`, keeping the address's own query (the ?v= that changes with the picture, ?alt=). */
export function cardImageAt(url: string, width: number): string {
  if (!isCardImageRoute(url)) return url;
  const absolute = /^https?:\/\//i.test(url);
  const u = new URL(url, "http://relative.invalid");
  u.searchParams.set("w", String(width));
  return absolute ? u.toString() : `${u.pathname}${u.search}${u.hash}`;
}

/** The srcset of the route's widths from `min` up, or undefined for an address that is not the route. */
export function cardImageSrcSet(url: string, min = 0): string | undefined {
  if (!isCardImageRoute(url)) return undefined;
  return CARD_IMAGE_WIDTHS.filter((w) => w >= min)
    .map((w) => `${cardImageAt(url, w)} ${w}w`)
    .join(", ");
}

/** The smallest width that covers `devicePixels`, else the largest there is. */
export function cardImageWidthFor(devicePixels: number): number {
  return CARD_IMAGE_WIDTHS.find((w) => w >= devicePixels) ?? CARD_IMAGE_WIDTHS[CARD_IMAGE_WIDTHS.length - 1];
}

/**
 * The `sizes` of a card's photo: the full width less the page's margins on a
 * phone, about 400 px in the grid beside the filters on a computer.
 */
export const CARD_PHOTO_SIZES = "(max-width: 760px) calc(100vw - 40px), 400px";
/** The small photo of a List row: 88 x 66, 72 x 54 on a phone. */
export const ROW_PHOTO_SIZES = "88px";
