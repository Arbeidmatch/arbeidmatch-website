import { Icon } from "@/components/site/Icon";
import { LIST_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";

/**
 * How many saw, liked and shared one of our jobs (ORDER 602, 30 November 2026).
 * HIS WORDS: "nu se vad si cate vizualizari au, distribuire etc". A quiet line
 * with the real numbers, 0 included; nothing is rounded up or hidden.
 */
export function JobNumbers({
  views,
  likes,
  shares,
  lang = "en",
  className = "jn",
}: {
  views: number | null | undefined;
  likes: number | null | undefined;
  shares: number | null | undefined;
  lang?: MarketLang;
  className?: string;
}) {
  const v = Math.max(0, Math.trunc(Number(views) || 0));
  const l = Math.max(0, Math.trunc(Number(likes) || 0));
  const s = Math.max(0, Math.trunc(Number(shares) || 0));
  return (
    <span className={className} role="img" aria-label={LIST_TEXTS[lang].numbers(v, l, s)}>
      <span>
        <Icon name="eye" />
        {v}
      </span>
      <span>
        <Icon name="heart" />
        {l}
      </span>
      <span>
        <Icon name="share" />
        {s}
      </span>
    </span>
  );
}
