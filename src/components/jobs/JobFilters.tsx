"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  COUNTRIES,
  DISTANCES,
  PER_PAGE_CHOICES,
  chosenCount,
  clearedFilters,
  filtersHref,
  filtersQuery,
  matches,
  optionCount,
  withChange,
  type CountryOption,
  type Distance,
  type FilterOptions,
  type FilterState,
  type Group,
  type JobCountry,
  type JobFacts,
  type SortKey,
} from "@/lib/market-jobs/filters";
import { publishListLink, resetListLink, type ListChip } from "@/lib/glimt/list-link";
import { FILTER_TEXTS, type FilterTexts } from "@/lib/market-jobs/filter-texts";
import { type MarketLang } from "@/lib/market-jobs/i18n";
import { indexItems, loadJobIndex, selectList, type IndexEntry, type IndexItem, type JobIndex } from "@/lib/market-jobs/job-index";
import { JobItems } from "./JobItems";
import { ListViewSwitch, useListView } from "./ListViewSwitch";

const NO_IDS: string[] = [];
const NO_ENTRIES: IndexEntry[] = [];

/** Long groups show their biggest options; "Show all" opens the rest in place (the mockup shows five counties, six trades). */
const TRADES_FIRST = 6;
const PLACES_FIRST = 5;

/** Two cities of each country for the popular chips (the approved mockup); All countries shows Norway's. */
const POPULAR_CITIES: Record<CountryOption, [string, string]> = {
  all: ["Oslo", "Bergen"],
  norway: ["Oslo", "Bergen"],
  denmark: ["Copenhagen", "Aarhus"],
  sweden: ["Stockholm", "Gothenburg"],
};

function toggle<T>(list: readonly T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** ORDER 1284: switching country clears what belongs to the old one: the county, the town and the distance. */
function withCountry(s: FilterState, country: CountryOption): FilterState {
  return withChange(s, { country, county: [], town: [], distance: 0 });
}

/** One group of the column: its title and its options, open, as in the approved mockup. */
function GroupBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="jb-grp">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/**
 * ORDER 711: a trade or town that has a page of its own carries a real link to
 * it, so a crawler follows it to the server-built page; a person's press on it
 * ticks the box and filters in place instead. Drawn in the text's own colour.
 */
const FACET_LINK_STYLE = { color: "inherit", textDecoration: "none" } as const;

function Opt({
  label,
  count,
  checked,
  onChange,
  sub = false,
  href,
  radio,
}: {
  label: string;
  count?: number;
  checked: boolean;
  onChange: () => void;
  sub?: boolean;
  href?: string;
  /** The country group is one choice: a radio of this name. */
  radio?: string;
}) {
  return (
    <label className={sub ? "jb-ck jb-sub" : "jb-ck"}>
      <input type={radio ? "radio" : "checkbox"} name={radio} checked={checked} onChange={onChange} />
      <span>
        {href ? (
          <a
            href={href}
            tabIndex={-1}
            style={FACET_LINK_STYLE}
            onClick={(e) => {
              e.preventDefault();
              onChange();
            }}
          >
            {label}
          </a>
        ) : (
          label
        )}
      </span>
      {count == null ? null : <em>{count}</em>}
    </label>
  );
}

/**
 * The column of filters, in the order of the approved mockup (23.12.2026):
 * on a computer beside the list, on a phone in the sheet. Counts are worked out
 * here from the jobs' facts, each with its own group left out; an option that
 * would give no job is not drawn (a chosen one stays, so it can be removed),
 * except the countries, which are always there.
 */
function Rail({
  s,
  facts,
  options,
  t,
  onChange,
  facetHrefs,
  near,
  alertsHref,
}: {
  s: FilterState;
  facts: readonly JobFacts[];
  options: FilterOptions;
  t: FilterTexts;
  onChange: (next: FilterState) => void;
  facetHrefs?: Record<string, string>;
  near: { name: string; county: string | null } | null;
  alertsHref: string;
}) {
  const [allTrades, setAllTrades] = useState(false);
  const [allPlaces, setAllPlaces] = useState(false);
  const count = (g: Group, v: string) => optionCount(facts, s, g, v);
  const set = (change: Partial<FilterState>) => onChange(withChange(s, change));
  const live = <T extends string>(g: Group, values: readonly T[], picked: readonly T[]) => values.filter((v) => picked.includes(v) || count(g, v) > 0);

  const tradesLive = options.trades.filter((o) => s.trade.includes(o.value) || count("trade", o.value) > 0);
  const trades = allTrades ? tradesLive : tradesLive.filter((o, i) => i < TRADES_FIRST || s.trade.includes(o.value));
  const placesLive = options.places
    .map((p) => ({ ...p, towns: p.towns.filter((tw) => s.town.includes(tw.value) || count("place", tw.value) > 0) }))
    .filter((p) => (p.county != null && (s.county.includes(p.county) || count("place", `county:${p.county}`) > 0)) || p.towns.length > 0);
  const places = allPlaces
    ? placesLive
    : placesLive.filter((p, i) => i < PLACES_FIRST || (p.county != null && s.county.includes(p.county)) || p.towns.some((tw) => s.town.includes(tw.value)));
  const employer = live("employer", options.employer, s.employer);
  const kind = live("kind", options.kind, s.kind);
  const hours = live("hours", options.hours, s.hours);
  const language = live("language", options.language, s.language);
  const level = live("level", options.level, s.level);
  const qual = live("qual", options.qual, s.qual);
  const apply = live("apply", options.apply, s.apply);
  const newToday = s.newToday || count("newToday", "") > 0;
  const housing = s.housing || count("housing", "") > 0;
  const many = s.many || count("many", "") > 0;

  return (
    <>
      <GroupBox title={t.country}>
        {(["all", ...COUNTRIES] as const).map((c) => (
          <Opt key={c} radio="jb-country" label={t.countryOpt[c]} checked={s.country === c} onChange={() => onChange(withCountry(s, c))} />
        ))}
      </GroupBox>

      {newToday ? (
        <GroupBox title={t.published}>
          <Opt label={t.newToday} count={count("newToday", "")} checked={s.newToday} onChange={() => set({ newToday: !s.newToday })} />
        </GroupBox>
      ) : null}

      {tradesLive.length > 0 ? (
        <GroupBox title={t.trade}>
          {trades.map((o) => (
            <Opt key={o.value} href={facetHrefs?.[`trade:${o.value}`]} label={o.label} count={count("trade", o.value)} checked={s.trade.includes(o.value)} onChange={() => set({ trade: toggle(s.trade, o.value) })} />
          ))}
          {!allTrades && trades.length < tradesLive.length ? (
            <button type="button" className="jb-more" onClick={() => setAllTrades(true)}>
              {t.showAllTrades}
            </button>
          ) : null}
        </GroupBox>
      ) : null}

      {placesLive.length > 0 ? (
        <GroupBox title={t.placeTitle[s.country]}>
          {places.map((p) => {
            // A county's towns are drawn once the county is chosen or the whole list is open, so the column stays short.
            const open = allPlaces || p.county == null || s.county.includes(p.county) || p.towns.some((tw) => s.town.includes(tw.value));
            return (
              <div key={p.county ?? "other"}>
                {p.county ? (
                  <Opt label={p.countyLabel ?? p.county} count={count("place", `county:${p.county}`)} checked={s.county.includes(p.county)} onChange={() => set({ county: toggle(s.county, p.county!) })} />
                ) : null}
                {open
                  ? p.towns.map((tw) => (
                      <Opt key={tw.value} href={facetHrefs?.[`town:${tw.value}`]} sub={p.county != null} label={tw.label} count={count("place", tw.value)} checked={s.town.includes(tw.value)} onChange={() => set({ town: toggle(s.town, tw.value) })} />
                    ))
                  : null}
              </div>
            );
          })}
          {!allPlaces && places.length < placesLive.length ? (
            <button type="button" className="jb-more" onClick={() => setAllPlaces(true)}>
              {t.showAllPlaces[s.country]}
            </button>
          ) : null}
        </GroupBox>
      ) : null}

      <GroupBox title={t.distance}>
        <select
          className="jb-sel"
          aria-label={t.distance}
          value={near ? s.distance : 0}
          disabled={!near}
          onChange={(e) => set({ distance: Number(e.target.value) as Distance })}
        >
          {DISTANCES.map((km) => (
            <option key={km} value={km}>
              {km ? t.withinKm(km) : t.onlyCity}
            </option>
          ))}
        </select>
        <p className="jb-hint">{near ? [near.name, near.county].filter(Boolean).join(", ") : t.distanceNeedsCity}</p>
      </GroupBox>

      {employer.length > 0 ? (
        <GroupBox title={t.employer}>
          {employer.map((v) => (
            <Opt key={v} label={t.employerOpt[v]} count={count("employer", v)} checked={s.employer.includes(v)} onChange={() => set({ employer: toggle(s.employer, v) })} />
          ))}
        </GroupBox>
      ) : null}

      {kind.length > 0 ? (
        <GroupBox title={t.employment}>
          {kind.map((v) => (
            <Opt key={v} label={t.kindOpt[v]} count={count("kind", v)} checked={s.kind.includes(v)} onChange={() => set({ kind: toggle(s.kind, v) })} />
          ))}
        </GroupBox>
      ) : null}

      {hours.length > 0 ? (
        <GroupBox title={t.hours}>
          {hours.map((v) => (
            <Opt key={v} label={t.hoursOpt[v]} count={count("hours", v)} checked={s.hours.includes(v)} onChange={() => set({ hours: toggle(s.hours, v) })} />
          ))}
        </GroupBox>
      ) : null}

      {language.length > 0 ? (
        <GroupBox title={t.language}>
          {language.map((v) => (
            <Opt key={v} label={v === "english" ? t.englishWorks : t.norwegianRequired} count={count("language", v)} checked={s.language.includes(v)} onChange={() => set({ language: toggle(s.language, v) })} />
          ))}
        </GroupBox>
      ) : null}

      {housing ? (
        <GroupBox title={t.housingGroup}>
          <Opt label={t.housingOffered} count={count("housing", "")} checked={s.housing} onChange={() => set({ housing: !s.housing })} />
        </GroupBox>
      ) : null}

      {many ? (
        <GroupBox title={t.positions}>
          <Opt label={t.many} count={count("many", "")} checked={s.many} onChange={() => set({ many: !s.many })} />
        </GroupBox>
      ) : null}

      {level.length > 0 ? (
        <GroupBox title={t.level}>
          {level.map((v) => (
            <Opt key={v} label={t.levelOpt[v]} count={count("level", v)} checked={s.level.includes(v)} onChange={() => set({ level: toggle(s.level, v) })} />
          ))}
        </GroupBox>
      ) : null}

      {qual.length > 0 ? (
        <GroupBox title={t.qualification}>
          {qual.map((v) => (
            <Opt key={v} label={t.qualOpt[v]} count={count("qual", v)} checked={s.qual.includes(v)} onChange={() => set({ qual: toggle(s.qual, v) })} />
          ))}
        </GroupBox>
      ) : null}

      {apply.length > 0 ? (
        <GroupBox title={t.deadline}>
          {apply.map((v) => (
            <Opt key={v} label={t.applyOpt[v]} count={count("apply", v)} checked={s.apply.includes(v)} onChange={() => set({ apply: toggle(s.apply, v) })} />
          ))}
        </GroupBox>
      ) : null}

      <div className="jb-alert">
        <b>{t.alertsTitle}</b>
        <p>{t.alertsText}</p>
        <Link className="jb-btn gold" href={alertsHref}>
          {t.chooseAlerts}
        </Link>
      </div>
    </>
  );
}

/** The page numbers in the compact pager: the first three near the start, else the first, the current one with its neighbours, and the last. */
export function pagesShown(page: number, pages: number): number[] {
  const want = page <= 3 ? [1, 2, 3, pages] : page >= pages - 2 ? [1, pages - 2, pages - 1, pages] : [1, page - 1, page, page + 1, pages];
  return [...new Set(want.filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
}

function ArrowSvg({ d, label }: { d: string; label: string }) {
  return (
    <>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
      {label ? <span className="sr-only">{label}</span> : null}
    </>
  );
}

/** The chosen filters as chips that close with one press. */
function chipsOf(s: FilterState, options: FilterOptions, t: FilterTexts): Array<{ key: string; label: string; next: FilterState }> {
  const out: Array<{ key: string; label: string; next: FilterState }> = [];
  const tradeLabel = new Map(options.trades.map((o) => [o.value, o.label]));
  const countyLabel = new Map(options.places.filter((p) => p.county).map((p) => [p.county!, p.countyLabel ?? p.county!]));
  const townLabel = new Map(options.places.flatMap((p) => p.towns.map((tw) => [tw.value, tw.label] as const)));
  if (s.country !== "all") out.push({ key: "country", label: t.countryOpt[s.country], next: withCountry(s, "all") });
  if (s.newToday) out.push({ key: "today", label: t.newToday, next: withChange(s, { newToday: false }) });
  for (const v of s.trade) out.push({ key: `t-${v}`, label: tradeLabel.get(v) ?? v, next: withChange(s, { trade: s.trade.filter((x) => x !== v) }) });
  for (const v of s.county) out.push({ key: `c-${v}`, label: countyLabel.get(v) ?? v, next: withChange(s, { county: s.county.filter((x) => x !== v) }) });
  for (const v of s.town) out.push({ key: `p-${v}`, label: townLabel.get(v) ?? v, next: withChange(s, { town: s.town.filter((x) => x !== v) }) });
  if (s.distance) out.push({ key: "km", label: t.withinKm(s.distance), next: withChange(s, { distance: 0 }) });
  for (const v of s.employer) out.push({ key: `e-${v}`, label: t.employerOpt[v], next: withChange(s, { employer: s.employer.filter((x) => x !== v) }) });
  for (const v of s.kind) out.push({ key: `k-${v}`, label: t.kindOpt[v], next: withChange(s, { kind: s.kind.filter((x) => x !== v) }) });
  for (const v of s.hours) out.push({ key: `h-${v}`, label: t.hoursOpt[v], next: withChange(s, { hours: s.hours.filter((x) => x !== v) }) });
  for (const v of s.language) out.push({ key: `l-${v}`, label: v === "english" ? t.englishWorks : t.norwegianRequired, next: withChange(s, { language: s.language.filter((x) => x !== v) }) });
  if (s.housing) out.push({ key: "housing", label: t.housingOffered, next: withChange(s, { housing: false }) });
  if (s.many) out.push({ key: "m", label: t.many, next: withChange(s, { many: false }) });
  for (const v of s.level) out.push({ key: `x-${v}`, label: t.levelOpt[v], next: withChange(s, { level: s.level.filter((x) => x !== v) }) });
  for (const v of s.qual) out.push({ key: `q-${v}`, label: t.qualOpt[v], next: withChange(s, { qual: s.qual.filter((x) => x !== v) }) });
  for (const v of s.apply) out.push({ key: `a-${v}`, label: t.applyOpt[v], next: withChange(s, { apply: s.apply.filter((x) => x !== v) }) });
  return out;
}

/** ORDER 711: what the browser needs to filter in place once the index has arrived. */
export type LiveList = {
  /** /jobs/index.json, with ?preview=1 for a member of staff's preview. */
  url: string;
};

/** ORDER 693: what the list's items need to draw themselves in the chosen view. */
export type ItemsProps = {
  /** The server's page of the list, until (or unless) the index has arrived. */
  entries: IndexEntry[];
  /** ORDER 1284: the server's Sponsored box, until the index has arrived. */
  sponsored?: IndexEntry[];
  ats: string;
  staffPictures: boolean;
  privateTest: boolean;
  /** The frozen test photo on a private test list (?testphoto=1); never on a public one. */
  testPhoto: boolean;
  /** Market jobs are on the list. */
  lede: boolean;
};

/** ORDER 1284: the hero of the approved look B: the title, the open count, the search of four parts, the popular chips. */
export type HeroProps = {
  /** A facet page's own heading; without it the title follows the country ("Jobs in Norway for skilled trades"). */
  heading?: string;
  /** The live count ("201 open today. New ones are added every day."), drawn bold. */
  subline?: string;
  lede: string;
  /** EN | NO | RO, when the list has market jobs. */
  langSwitch?: ReactNode;
  eyebrow: string;
};

function SearchIcon() {
  return (
    <svg className="jb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg className="jb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg className="jb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

export function JobFilters({
  lang,
  path,
  langParam,
  state,
  facts,
  options,
  shown,
  page,
  pages,
  emailHref,
  facetHrefs,
  live,
  items: listItems,
  ids = NO_IDS,
  hero,
  near = null,
  inCountry,
  before,
  after,
}: {
  lang: MarketLang;
  /** Where a changed choice goes: /jobs, or the page of a facet that is a list of its own. */
  path: string;
  /** The page's ?lang=, carried on every address. */
  langParam: string | null;
  state: FilterState;
  facts: JobFacts[];
  options: FilterOptions;
  /** How many jobs the list has with these filters. */
  shown: number;
  page: number;
  pages: number;
  emailHref: string;
  facetHrefs?: Record<string, string>;
  /** ORDER 711: load the index and filter in place; without it (or when it fails to load) every choice is a new page. */
  live?: LiveList;
  items: ItemsProps;
  /** ORDER 955: the id of every job the server's list leaves, held by the link to Glimt until the index has arrived. */
  ids?: string[];
  hero: HeroProps;
  /** ORDER 1284: the city in City as the server resolved it for the distance; null for a county or an unknown name. */
  near?: { name: string; county: string | null } | null;
  /** ORDER 1284: open jobs in the server's chosen country before any filter. */
  inCountry: number;
  /** The sign-up band above the list (a short list) and the links below it. */
  before?: ReactNode;
  after?: ReactNode;
}) {
  const t = FILTER_TEXTS[lang];
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState<FilterState>(state);
  const sheetRef = useRef<HTMLDivElement>(null);
  const extra = useMemo(() => ({ lang: langParam }), [langParam]);

  // ORDER 711: the whole list, loaded once. Until it arrives, and for good if it
  // never does, the page works as before: the server's list, a choice a new page.
  const [index, setIndex] = useState<JobIndex | null>(null);
  const liveUrl = live?.url;
  useEffect(() => {
    if (!liveUrl) return;
    let gone = false;
    void loadJobIndex(liveUrl).then((idx) => {
      if (!gone && idx) setIndex(idx);
    });
    return () => {
      gone = true;
    };
  }, [liveUrl]);
  const items = useMemo<IndexItem[] | null>(() => (index ? indexItems(index.own, index.market, lang) : null), [index, lang]);
  // A word or place search was answered by the server, which also read the
  // advert's whole text and the distance: the browser keeps exactly the jobs it left.
  const searchedIds = useMemo(() => (state.q || state.where ? new Set(facts.map((f) => f.id)) : null), [state.q, state.where, facts]);

  // The choice shows at once; without the index the list follows when the server has rendered the new address.
  const [view, setView] = useState<FilterState>(state);
  const stateKey = filtersHref(path, state);
  const [seenKey, setSeenKey] = useState(stateKey);
  if (seenKey !== stateKey) {
    setSeenKey(stateKey);
    setView(state);
  }

  const sel = useMemo(() => {
    if (!items) return null;
    // "Clear all" also clears the search; then every job is in.
    const keep = searchedIds && (view.q || view.where) ? (i: IndexItem) => searchedIds.has(i.facts.id) : () => true;
    return selectList(items, view, keep);
  }, [items, view, searchedIds]);

  const go = (next: FilterState) => {
    setView(next);
    // ORDER 1284: the distance is measured on the server (the place file stays there), so a new distance is a new page.
    if (sel && next.distance === state.distance) {
      // ORDER 711: worked out here, so only the address changes: shareable, no request, no new page.
      window.history.replaceState(null, "", filtersHref(path, next, extra));
      return;
    }
    startTransition(() => router.push(filtersHref(path, next, extra), { scroll: false }));
  };

  const openSheet = () => {
    setDraft(view);
    setSheet(true);
  };

  useEffect(() => {
    if (!sheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheet(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [sheet]);

  const nowFacts = sel ? sel.facts : facts;
  const nowOptions = sel ? sel.options : options;
  const nowShown = sel ? sel.shown : pending ? facts.filter((f) => matches(f, view)).length : shown;
  const nowPage = sel ? sel.page : page;
  const nowPages = sel ? sel.pages : pages;
  const nowSponsored = sel ? sel.sponsored : (listItems.sponsored ?? NO_ENTRIES);
  // A country with no open job at all draws "Jobs in <country> are coming"; one whose filters leave none draws "no jobs match".
  const nowInCountry = sel ? sel.inCountry : view.country === state.country ? inCountry : nowFacts.filter((f) => view.country === "all" || f.country === view.country).length;
  const coming = view.country !== "all" && nowInCountry === 0;
  const pageState = sel ? view : state;

  const chosen = chosenCount(view);
  const chips = chipsOf(view, nowOptions, t);
  // ORDER 955: Glimt reads this list's choices, never holds its own copy: the one store (src/lib/glimt/list-link.ts).
  const goRef = useRef(go);
  goRef.current = go;
  const linkView = sel ? view : state;
  const linkIds = sel ? sel.ids : ids;
  useEffect(() => {
    if (path !== "/jobs") return;
    const s = linkView;
    const to = (next: FilterState) => () => goRef.current(next);
    const listChips: ListChip[] = chipsOf(s, nowOptions, t).map((c) => ({ key: c.key, label: c.label, remove: to(c.next) }));
    if (s.q) listChips.push({ key: "word", label: s.q, remove: to(withChange(s, { q: "" })) });
    if (s.where) listChips.push({ key: "where", label: s.where, remove: to(withChange(s, { where: "" })) });
    publishListLink({ active: listChips.length > 0, ids: linkIds, chips: listChips, clear: to(clearedFilters(s)) });
  }, [path, linkView, linkIds, nowOptions, t]);
  useEffect(() => resetListLink, []);

  const draftShown = useMemo(() => nowFacts.filter((f) => matches(f, draft)).length, [nowFacts, draft]);

  const sortSelect = (
    <select className="jb-sel" value={view.sort} aria-label={t.sort} onChange={(e) => go(withChange(view, { sort: e.target.value as SortKey }))}>
      {(["rec", "new", "apply", "pos"] as const).map((k) => (
        <option key={k} value={k}>
          {t.sortBy[k]}
        </option>
      ))}
    </select>
  );

  /** A page of the list: a link to its address, which in place only turns the page. */
  const pageLink = (key: string, p: number, className: string, label: ReactNode, current = false) => (
    <Link
      key={key}
      className={className}
      aria-current={current ? "page" : undefined}
      href={filtersHref(path, { ...pageState, page: p }, extra)}
      // ORDER 1067: a page of this same list is turned in place; nothing is loaded for it in advance.
      prefetch={false}
      scroll={false}
      onClick={
        sel
          ? (e) => {
              e.preventDefault();
              go(withChange(view, { page: p }));
            }
          : undefined
      }
    >
      {label}
    </Link>
  );

  // ORDER 693: the visitor's view, remembered on the device; the server's page until the index has arrived.
  const [listView, setListView] = useListView();
  const itemProps = {
    view: listView,
    lang,
    privateTest: listItems.privateTest || index?.privateTest === true,
    testPhoto: listItems.testPhoto,
    staffPictures: listItems.staffPictures,
    ats: listItems.ats || index?.ats || "",
    flags: view.country === "all",
  };

  // The search keeps every other choice (the word, the city and the country are the form's own fields); a new search starts on the first page.
  const keep = [...filtersQuery(withChange(view, { q: "", where: "", country: "all" }), { lang: langParam }).entries()];
  const country = view.country;
  const countryWord = country === "all" ? "" : t.countryOpt[country as JobCountry];
  const chipHref = (change: Partial<FilterState>) => filtersHref(path, withChange(clearedFilters(view), { country, ...change }), extra);
  const popularTrades = nowOptions.trades.filter((o) => optionCount(nowFacts, withChange(clearedFilters(view), { country }), "trade", o.value) > 0).slice(0, 4);

  return (
    <>
      <section className="jb-hero">
        <div className="jb-wrap">
          <div className="jb-top">
            <span className="jb-eb">{hero.eyebrow}</span>
            {hero.langSwitch ?? null}
          </div>
          <h1>{hero.heading ?? t.title(country)}</h1>
          <p className="jb-line">
            {hero.subline && !coming ? <b>{hero.subline}</b> : null} {hero.lede}
          </p>
          <form className="jb-search" action={path} method="get" role="search">
            <label className="jb-field">
              <SearchIcon />
              <input type="search" name="q" defaultValue={state.q} placeholder={t.tradeExample} aria-label={t.searchWordLabel} />
            </label>
            <label className="jb-field">
              <PinIcon />
              <input type="search" name="where" defaultValue={state.where} placeholder={t.city} aria-label={t.city} />
            </label>
            <label className="jb-field">
              <GlobeIcon />
              <select name="country" value={country} aria-label={t.country} onChange={(e) => go(withCountry(view, e.target.value as CountryOption))}>
                {(["all", ...COUNTRIES] as const).map((c) => (
                  <option key={c} value={c}>
                    {t.countryOpt[c]}
                  </option>
                ))}
              </select>
            </label>
            {keep.map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <button className="jb-btn gold" type="submit">
              {t.search}
            </button>
          </form>
          {popularTrades.length > 0 || country !== "all" ? (
            <div className="jb-chips">
              {t.popular}{" "}
              {popularTrades.map((o) => (
                <a key={o.value} href={facetHrefs?.[`trade:${o.value}`] && country === "all" ? facetHrefs[`trade:${o.value}`] : chipHref({ trade: [o.value] })}>
                  {o.label}
                </a>
              ))}
              {POPULAR_CITIES[country].map((c) => (
                <a key={c} href={chipHref({ where: c })}>
                  {c}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {before ?? null}

      <div className="jb-wrap jb-body" aria-busy={pending}>
        <aside className="jb-rail" aria-label={t.filters}>
          <Rail s={view} facts={nowFacts} options={nowOptions} t={t} onChange={go} facetHrefs={facetHrefs} near={near} alertsHref={emailHref} />
        </aside>

        <div className="jb-main">
          <div className="jb-rhead">
            <h2>
              {t.allJobs}
              <span>{coming ? countryWord : t.results(nowShown)}</span>
            </h2>
            <label className="jb-sort">
              <span>{t.sort}</span>
              {sortSelect}
            </label>
          </div>

          {chips.length > 0 ? (
            <div className="jb-active">
              {chips.map((c) => (
                <button key={c.key} type="button" aria-label={t.remove(c.label)} onClick={() => go(c.next)}>
                  {c.label}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              ))}
              <button type="button" className="jb-clear" onClick={() => go(clearedFilters(view))}>
                {t.clearAll}
              </button>
            </div>
          ) : null}

          {!coming && nowSponsored.length > 0 ? (
            <section className="jb-spons" aria-labelledby="jb-spons-h">
              <div className="jb-sph">
                <h3 id="jb-spons-h">{t.sponsored}</h3>
              </div>
              <JobItems entries={nowSponsored} {...itemProps} view="list" />
            </section>
          ) : null}

          {coming ? (
            <div className="jb-soon">
              <h3>{t.comingTitle(countryWord)}</h3>
              <p>{t.comingText(countryWord)}</p>
              <Link className="jb-btn gold" href={emailHref}>
                {t.chooseAlerts}
              </Link>
            </div>
          ) : nowShown === 0 ? (
            <div className="jf-empty jb-empty">
              <p>{t.noMatch}</p>
              <button type="button" className="jb-btn ghost" onClick={() => go(clearedFilters(view))}>
                {t.clearAll}
              </button>
            </div>
          ) : (
            <>
              <div className="jv-tb">
                <ListViewSwitch view={listView} onChange={setListView} lang={lang} />
              </div>
              <JobItems entries={sel ? sel.entries : listItems.entries} {...itemProps} />
            </>
          )}

          {!coming && nowShown > 0 ? (
            // Approved 19 December 2026: one compact row (first, the pages round the current one, last) and one line below.
            <nav className="jf-pager jb-pages" aria-label={t.pages}>
              <div className="jf-pgbar">
                {nowPage > 1 ? (
                  pageLink("prev", nowPage - 1, "jf-pg jf-ar", <ArrowSvg d="M15 18l-6-6 6-6" label={t.previous} />)
                ) : (
                  <span className="jf-pg jf-ar" aria-hidden="true">
                    <ArrowSvg d="M15 18l-6-6 6-6" label="" />
                  </span>
                )}
                {pagesShown(nowPage, nowPages).map((p, i, all) => (
                  <Fragment key={p}>
                    {i > 0 && p - all[i - 1] > 1 ? (
                      <span className="jf-gap" aria-hidden="true">
                        …
                      </span>
                    ) : null}
                    {pageLink(String(p), p, p === nowPage ? "jf-pg on" : "jf-pg", p, p === nowPage)}
                  </Fragment>
                ))}
                {nowPage < nowPages ? (
                  pageLink("next", nowPage + 1, "jf-pg jf-ar", <ArrowSvg d="M9 6l6 6-6 6" label={t.next} />)
                ) : (
                  <span className="jf-pg jf-ar" aria-hidden="true">
                    <ArrowSvg d="M9 6l6 6-6 6" label="" />
                  </span>
                )}
              </div>
              <div className="jf-pmeta">
                <span>{t.pageOf(nowPage, nowPages)}</span>
                <span className="jf-dot" aria-hidden="true" />
                <label className="jf-per">
                  <span>{t.show}</span>
                  <select className="jb-sel" value={view.per} onChange={(e) => go(withChange(view, { per: Number(e.target.value) }))}>
                    {PER_PAGE_CHOICES.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <span>{t.perPage}</span>
                </label>
              </div>
            </nav>
          ) : null}

          {after ?? null}
        </div>

        <button type="button" className="jb-btn gold jb-fab" onClick={openSheet} aria-haspopup="dialog">
          <svg className="jb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          {t.filtersButton(chosen)}
        </button>
      </div>

      {sheet ? (
        <div className="jf-dim" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="jf-sheet jb-sheet" role="dialog" aria-modal="true" aria-label={t.filters} tabIndex={-1} ref={sheetRef}>
            <div className="jb-sheet-h">
              <b>{t.filters}</b>
              <button type="button" className="jb-btn ghost" onClick={() => setSheet(false)}>
                {t.close}
              </button>
            </div>
            <div className="jf-sheet-body jb-rail-sheet">
              <Rail s={draft} facts={nowFacts} options={nowOptions} t={t} onChange={setDraft} facetHrefs={facetHrefs} near={near} alertsHref={emailHref} />
            </div>
            <div className="jf-foot">
              <button type="button" className="jb-btn ghost" onClick={() => setDraft(clearedFilters(draft))}>
                {t.clearAll}
              </button>
              <button
                type="button"
                className="jb-btn gold"
                onClick={() => {
                  setSheet(false);
                  go({ ...draft, page: 1 });
                }}
              >
                {t.showJobs(draftShown)}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
