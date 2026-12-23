/**
 * ORDER 1287, DO 7, his words of 23 December 2026: "si la chat sa fie unde scrie clientul sa fie Client daca nu
 * este logat, si daca este logat sa i apara first name, data si ora si minutele cand a trimis mesajul" and "si
 * raspunsurile chatului sa aiba ora".
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** dd.mm.yyyy, the one date form of every screen (7 December 2026). */
export function chatDate(at: Date): string {
  return `${pad(at.getDate())}.${pad(at.getMonth() + 1)}.${at.getFullYear()}`;
}

export function chatTime(at: Date): string {
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

export type ChatViewer = { signedIn: boolean; firstName: string | null };

/** Over the visitor's message: "Client", or the first name with the date and the time when signed in. */
export function visitorLabel(viewer: ChatViewer, at: Date): string {
  if (!viewer.signedIn) return "Client";
  const name = viewer.firstName?.trim() || "You";
  return `${name} · ${chatDate(at)} ${chatTime(at)}`;
}

/** Over an answer: "Help chat" and the time, with the date when signed in. */
export function answerLabel(viewer: ChatViewer, at: Date): string {
  return viewer.signedIn ? `Help chat · ${chatDate(at)} ${chatTime(at)}` : `Help chat · ${chatTime(at)}`;
}

/** DO 8: at most this many questions per visitor in the window, counted in the tab. */
export const RATE_LIMIT = { max: 40, windowMs: 10 * 60 * 1000 } as const;

/** The times still inside the window, and whether one more question may be asked. */
export function rateCheck(times: number[], now: number): { allowed: boolean; kept: number[] } {
  const kept = times.filter((t) => now - t < RATE_LIMIT.windowMs);
  return { allowed: kept.length < RATE_LIMIT.max, kept };
}
