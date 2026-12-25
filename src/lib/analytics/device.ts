/**
 * The kind of device a page was opened on (ORDER 1060), worked out on the server
 * from the browser signature. Only the kind leaves this function: the signature
 * is never stored or sent on.
 *
 * Phone, tablet and computer are told reliably. The other four only when the
 * browser names itself, so some of them are counted as a phone or a computer:
 * an Apple Watch shows an iPhone signature, an iPad on its default setting shows
 * a Mac one. A signature that says nothing is null, never a guess.
 */
export type DeviceKind = "phone" | "tablet" | "computer" | "tv" | "watch" | "car" | "console";

/** First match wins: a console, a car, a TV and a watch also carry the words of a computer or a phone. */
const RULES: readonly (readonly [DeviceKind, RegExp])[] = [
  ["console", /playstation|xbox|nintendo/i],
  ["car", /\btesla\/|qtcarbrowser|android automotive/i],
  // Samsung names its watches SM-R and SM-L, with three digits.
  ["watch", /\bwatch\b|watchos|wear ?os|\bsm-[rl]\d{3}/i],
  ["tv", /smart-?\s?tv|hbbtv|netcast|web0s|google ?tv|android ?tv|apple ?tv|crkey|bravia|\baft[a-z0-9]+\b|\broku\b|viera|vidaa|\btv\b/i],
  // "Tablet PC" is in the signature of old Windows computers.
  ["tablet", /ipad|\btablet\b(?! pc)|playbook|kindle|\bsilk\/(?!.*\bmobile\b)|android(?!.*\bmobile\b)/i],
  ["phone", /iphone|ipod|android|windows phone|iemobile|blackberry|\bbb10\b|opera mini|opera mobi|kaios|\bmobile\b/i],
  ["computer", /windows nt|macintosh|\bcros\b|x11|linux/i],
];

export function deviceKind(userAgent: string | null | undefined): DeviceKind | null {
  const ua = userAgent ?? "";
  return RULES.find(([, rule]) => rule.test(ua))?.[0] ?? null;
}
