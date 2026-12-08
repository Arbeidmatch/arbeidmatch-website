import type { ListTexts } from "./i18n";

/**
 * ORDER 819: the pay line of one of our own jobs, for the list card, the job page
 * and the phone pay bar. A stated rate is shown as the advert gives it; without one
 * the line says the pay is agreed at the interview, because the job is ours and that
 * is when it is set. Market jobs keep their own wording ("Pay in the advert") and do
 * not come through here.
 */
export function ownPayLine(rate: string | null | undefined, texts: Pick<ListTexts, "payAtInterview">): string {
  const stated = (rate ?? "").trim();
  return stated || texts.payAtInterview;
}
