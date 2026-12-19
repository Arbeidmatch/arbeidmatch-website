"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { NavLink } from "@/components/site/NavLink";
import {
  PER_PAGE_CHOICES,
  agreedCount,
  chosenCount,
  clearedFilters,
  filtersHref,
  matches,
  optionCount,
  payOn,
  withChange,
  type FilterOptions,
  type FilterState,
  type Group,
  type JobFacts,
  type PayUnit,
  type SortKey,
} from "@/lib/market-jobs/filters";
import { publishListLink, resetListLink, type ListChip } from "@/lib/glimt/list-link";
import { FILTER_TEXTS, formatNok, type FilterTexts } from "@/lib/market-jobs/filter-texts";
import { VIEW_TEXTS, type MarketLang } from "@/lib/market-jobs/i18n";
import { indexItems, loadJobIndex, selectList, type IndexEntry, type IndexItem, type JobIndex } from "@/lib/market-jobs/job-index";
import { JobItems } from "./JobItems";
import { ListViewSwitch, useListView } from "./ListViewSwitch";

const NO_IDS: string[] = [];

/** Long groups show their biggest options; "Show all" opens the rest in place. */
const SHOWN_FIRST = 4;

/**
 * His word, 8 December 2026: "filtrul de plata sa nu mai fie, ca multe din anunturi nu au plata spusa".
 * The pay range is not offered; an older link that carries one is read without it (filters.ts).
 */
const PAY_FILTER: boolean = false;

type GroupKey = "trade" | "place" | "language" | "qualification" | "pay" | "employment" | "apply" | "positions";
/** The mockup's first view on a computer: the first five groups open, the last three closed. */
const DESK_OPEN: Record<GroupKey, boolean> = { trade: true, place: true, language: true, qualification: true, pay: true, employment: false, apply: false, positions: false };

function toggle<T>(list: readonly T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function groupChosen(s: FilterState, g: GroupKey): number {
  switch (g) {
    case "trade":
      return s.trade.length;
    case "place":
      return s.county.length + s.town.length;
    case "language":
      return s.language.length;
    case "qualification":
      return s.experience ? 1 : 0;
    case "pay":
      return payOn(s) ? 1 : 0;
    case "employment":
      return s.kind.length + (s.fullTime ? 1 : 0) + (s.housing ? 1 : 0);
    case "apply":
      return s.apply.length;
    case "positions":
      return s.many ? 1 : 0;
  }
}

function amountOf(v: string): number | null {
  const s = v.replace(/[\s.,]/g, "");
  return /^\d{1,9}$/.test(s) ? Number(s) : null;
}

/** One group of the column: the heading with its chosen count, and its options when open. */
function GroupBox({ title, chosen, open, onToggle, children }: { title: string; chosen: number; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="jf-grp" data-open={open ? "true" : "false"}>
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span>{title}</span>
        {chosen > 0 ? <span className="jf-n">{chosen}</span> : null}
        <i aria-hidden="true">&#9662;</i>
      </button>
      {open ? <div className="jf-opts">{children}</div> : null}
    </div>
  );
}

/**
 * ORDER 711: a trade or town that has a page of its own carries a real link to
 * it, so a crawler follows it to the server-built page; a person's press on it
 * ticks the box and filters in place instead. Drawn in the text's own colour,
 * so the option looks exactly as before.
 */
const FACET_LINK_STYLE = { color: "inherit", textDecoration: "none" } as const;

function Opt({ label, count, checked, onChange, sub = false, href }: { label: string; count: number; checked: boolean; onChange: () => void; sub?: boolean; href?: string }) {
  return (
    <label className={sub ? "jf-opt jf-sub" : "jf-opt"}>
      <input type="checkbox" checked={checked} onChange={onChange} />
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
      <em>{count}</em>
    </label>
  );
}

/**
 * The column of filters: on a computer beside the list, on a phone in the
 * bottom sheet. Counts are worked out here from the jobs' facts, so the number
 * beside each option is the list it gives with the other groups as they are.
 */
function Rail({
  s,
  facts,
  options,
  t,
  onChange,
  isOpen,
  onToggle,
  payCommitMode,
  facetHrefs,
}: {
  s: FilterState;
  facts: readonly JobFacts[];
  options: FilterOptions;
  t: FilterTexts;
  onChange: (next: FilterState) => void;
  isOpen: (g: GroupKey) => boolean;
  onToggle: (g: GroupKey) => void;
  /** On a computer the pay range applies when the field is left or Enter is pressed; in the sheet as it is typed. */
  payCommitMode: "blur" | "input";
  facetHrefs?: Record<string, string>;
}) {
  const [allTrades, setAllTrades] = useState(false);
  const [allPlaces, setAllPlaces] = useState(false);
  const [from, setFrom] = useState(s.from == null ? "" : String(s.from));
  const [to, setTo] = useState(s.to == null ? "" : String(s.to));
  // A range changed from outside (a chip closed, Clear all, Back): the fields follow it.
  const [seen, setSeen] = useState({ from: s.from, to: s.to });
  if (seen.from !== s.from || seen.to !== s.to) {
    setSeen({ from: s.from, to: s.to });
    setFrom(s.from == null ? "" : String(s.from));
    setTo(s.to == null ? "" : String(s.to));
  }

  const count = (g: Group, v: string) => optionCount(facts, s, g, v);
  const set = (change: Partial<FilterState>) => onChange(withChange(s, change));
  const commitPay = (f: string, tt: string) => {
    const nf = amountOf(f);
    const nt = amountOf(tt);
    if (nf !== s.from || nt !== s.to) set({ from: nf, to: nt });
  };

  const trades = allTrades ? options.trades : options.trades.filter((o, i) => i < SHOWN_FIRST || s.trade.includes(o.value));
  const places = allPlaces
    ? options.places
    : options.places.filter(
        (p, i) => i < SHOWN_FIRST || (p.county != null && s.county.includes(p.county)) || p.towns.some((tw) => s.town.includes(tw.value)),
      );

  return (
    <>
      <div className="jf-head">
        <b>{t.filters}</b>
        <button type="button" className="jf-link" onClick={() => onChange(clearedFilters(s))}>
          {t.clearAll}
        </button>
      </div>

      {options.trades.length > 0 ? (
        <GroupBox title={t.trade} chosen={groupChosen(s, "trade")} open={isOpen("trade")} onToggle={() => onToggle("trade")}>
          {trades.map((o) => (
            <Opt key={o.value} href={facetHrefs?.[`trade:${o.value}`]} label={o.label} count={count("trade", o.value)} checked={s.trade.includes(o.value)} onChange={() => set({ trade: toggle(s.trade, o.value) })} />
          ))}
          {!allTrades && trades.length < options.trades.length ? (
            <button type="button" className="jf-link jf-more" onClick={() => setAllTrades(true)}>
              {t.showAllTrades}
            </button>
          ) : null}
        </GroupBox>
      ) : null}

      {options.places.length > 0 ? (
        <GroupBox title={t.where} chosen={groupChosen(s, "place")} open={isOpen("place")} onToggle={() => onToggle("place")}>
          <p className="jf-hint">{t.whereHint}</p>
          {places.map((p) => (
            <div key={p.county ?? "other"}>
              {p.county ? (
                <Opt label={p.countyLabel ?? p.county} count={count("place", `county:${p.county}`)} checked={s.county.includes(p.county)} onChange={() => set({ county: toggle(s.county, p.county!) })} />
              ) : null}
              {p.towns.map((tw) => (
                <Opt key={tw.value} href={facetHrefs?.[`town:${tw.value}`]} sub={p.county != null} label={tw.label} count={count("place", tw.value)} checked={s.town.includes(tw.value)} onChange={() => set({ town: toggle(s.town, tw.value) })} />
              ))}
            </div>
          ))}
          {!allPlaces && places.length < options.places.length ? (
            <button type="button" className="jf-link jf-more" onClick={() => setAllPlaces(true)}>
              {t.showAllCounties}
            </button>
          ) : null}
        </GroupBox>
      ) : null}

      {options.language.length > 0 ? (
        <GroupBox title={t.language} chosen={groupChosen(s, "language")} open={isOpen("language")} onToggle={() => onToggle("language")}>
          {options.language.map((v) => (
            <Opt
              key={v}
              label={v === "english" ? t.englishWorks : t.norwegianRequired}
              count={count("language", v)}
              checked={s.language.includes(v)}
              onChange={() => set({ language: toggle(s.language, v) })}
            />
          ))}
        </GroupBox>
      ) : null}

      {options.experience ? (
        <GroupBox title={t.qualification} chosen={groupChosen(s, "qualification")} open={isOpen("qualification")} onToggle={() => onToggle("qualification")}>
          <Opt label={t.experience} count={count("experience", "")} checked={s.experience} onChange={() => set({ experience: !s.experience })} />
        </GroupBox>
      ) : null}

      {PAY_FILTER ? (
      <GroupBox title={t.pay} chosen={groupChosen(s, "pay")} open={isOpen("pay")} onToggle={() => onToggle("pay")}>
        <div className="jf-payrow">
          <select className="jf-sel" aria-label={t.payPer} value={s.unit} onChange={(e) => set({ unit: e.target.value as PayUnit })}>
            {(["hour", "month", "year"] as const).map((u) => (
              <option key={u} value={u}>
                {t.unit[u]}
              </option>
            ))}
          </select>
        </div>
        <div className="jf-payrow jf-two">
          <input
            className="jf-inp"
            type="number"
            inputMode="numeric"
            min={0}
            step={s.unit === "hour" ? 10 : 1000}
            placeholder={t.from}
            aria-label={t.from}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (payCommitMode === "input") commitPay(e.target.value, to);
            }}
            onBlur={() => commitPay(from, to)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitPay(from, to);
            }}
          />
          <input
            className="jf-inp"
            type="number"
            inputMode="numeric"
            min={0}
            step={s.unit === "hour" ? 10 : 1000}
            placeholder={t.to}
            aria-label={t.to}
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              if (payCommitMode === "input") commitPay(from, e.target.value);
            }}
            onBlur={() => commitPay(from, to)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitPay(from, to);
            }}
          />
        </div>
        <Opt label={t.agreedToo} count={agreedCount(facts, s)} checked={s.agreed} onChange={() => set({ agreed: !s.agreed })} />
      </GroupBox>
      ) : null}

      {options.kind.length > 0 || options.fullTime || options.housing ? (
        <GroupBox title={t.employment} chosen={groupChosen(s, "employment")} open={isOpen("employment")} onToggle={() => onToggle("employment")}>
          {options.kind.map((v) => (
            <Opt key={v} label={v === "permanent" ? t.permanent : t.temporary} count={count("kind", v)} checked={s.kind.includes(v)} onChange={() => set({ kind: toggle(s.kind, v) })} />
          ))}
          {options.fullTime ? <Opt label={t.fullTime} count={count("fullTime", "")} checked={s.fullTime} onChange={() => set({ fullTime: !s.fullTime })} /> : null}
          {options.housing ? <Opt label={t.housing} count={count("housing", "")} checked={s.housing} onChange={() => set({ housing: !s.housing })} /> : null}
        </GroupBox>
      ) : null}

      {options.apply.length > 0 ? (
        <GroupBox title={t.applyBy} chosen={groupChosen(s, "apply")} open={isOpen("apply")} onToggle={() => onToggle("apply")}>
          {options.apply.map((v) => (
            <Opt key={v} label={v === "date" ? t.hasDate : t.asap} count={count("apply", v)} checked={s.apply.includes(v)} onChange={() => set({ apply: toggle(s.apply, v) })} />
          ))}
        </GroupBox>
      ) : null}

      {options.many ? (
        <GroupBox title={t.positions} chosen={groupChosen(s, "positions")} open={isOpen("positions")} onToggle={() => onToggle("positions")}>
          <Opt label={t.many} count={count("many", "")} checked={s.many} onChange={() => set({ many: !s.many })} />
        </GroupBox>
      ) : null}
    </>
  );
}

/** The chosen filters as chips that close with one press. */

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

function chipsOf(s: FilterState, options: FilterOptions, t: FilterTexts, lang: MarketLang): Array<{ key: string; label: string; next: FilterState }> {
  const out: Array<{ key: string; label: string; next: FilterState }> = [];
  const tradeLabel = new Map(options.trades.map((o) => [o.value, o.label]));
  const countyLabel = new Map(options.places.filter((p) => p.county).map((p) => [p.county!, p.countyLabel ?? p.county!]));
  const townLabel = new Map(options.places.flatMap((p) => p.towns.map((tw) => [tw.value, tw.label] as const)));
  for (const v of s.trade) out.push({ key: `t-${v}`, label: tradeLabel.get(v) ?? v, next: withChange(s, { trade: s.trade.filter((x) => x !== v) }) });
  for (const v of s.county) out.push({ key: `c-${v}`, label: countyLabel.get(v) ?? v, next: withChange(s, { county: s.county.filter((x) => x !== v) }) });
  for (const v of s.town) out.push({ key: `p-${v}`, label: townLabel.get(v) ?? v, next: withChange(s, { town: s.town.filter((x) => x !== v) }) });
  for (const v of s.language) out.push({ key: `l-${v}`, label: v === "english" ? t.englishWorks : t.norwegianRequired, next: withChange(s, { language: s.language.filter((x) => x !== v) }) });
  if (s.experience) out.push({ key: "q", label: t.experience, next: withChange(s, { experience: false }) });
  for (const v of s.kind) out.push({ key: `k-${v}`, label: v === "permanent" ? t.permanent : t.temporary, next: withChange(s, { kind: s.kind.filter((x) => x !== v) }) });
  if (s.fullTime) out.push({ key: "ft", label: t.fullTime, next: withChange(s, { fullTime: false }) });
  if (s.housing) out.push({ key: "h", label: t.housing, next: withChange(s, { housing: false }) });
  for (const v of s.apply) out.push({ key: `a-${v}`, label: v === "date" ? t.hasDate : t.asap, next: withChange(s, { apply: s.apply.filter((x) => x !== v) }) });
  if (s.many) out.push({ key: "m", label: t.many, next: withChange(s, { many: false }) });
  if (payOn(s)) {
    out.push({
      key: "pay",
      label: t.payChip(s.from != null ? formatNok(s.from, lang) : null, s.to != null ? formatNok(s.to, lang) : null, s.unit),
      next: withChange(s, { from: null, to: null }),
    });
  }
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
  ats: string;
  staffPictures: boolean;
  privateTest: boolean;
  /** The frozen test photo on a private test list (?testphoto=1); never on a public one. */
  testPhoto: boolean;
  /** "With local employers in Norway" once above the list: only when market jobs are on it. */
  lede: boolean;
};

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
}) {
  const t = FILTER_TEXTS[lang];
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deskOpen, setDeskOpen] = useState<Record<GroupKey, boolean>>(DESK_OPEN);
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState<FilterState>(state);
  const [sheetGroup, setSheetGroup] = useState<GroupKey | null>(null);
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
  // advert's whole text: the browser keeps exactly the jobs it left.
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
    if (sel) {
      // ORDER 711: worked out here, so only the address changes: shareable, no request, no new page.
      window.history.replaceState(null, "", filtersHref(path, next, extra));
      return;
    }
    startTransition(() => router.push(filtersHref(path, next, extra), { scroll: false }));
  };

  const openSheet = () => {
    setDraft(view);
    const firstChosen = (Object.keys(DESK_OPEN) as GroupKey[]).find((g) => groupChosen(view, g) > 0);
    setSheetGroup(firstChosen ?? "trade");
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
  const pageState = sel ? view : state;

  const chosen = chosenCount(view);
  const chips = chipsOf(view, nowOptions, t, lang);
  // ORDER 955: Glimt reads this list's choices, never holds its own copy: the one store (src/lib/glimt/list-link.ts).
  const goRef = useRef(go);
  goRef.current = go;
  const linkView = sel ? view : state;
  const linkIds = sel ? sel.ids : ids;
  useEffect(() => {
    if (path !== "/jobs") return;
    const s = linkView;
    const to = (next: FilterState) => () => goRef.current(next);
    const listChips: ListChip[] = chipsOf(s, nowOptions, t, lang).map((c) => ({ key: c.key, label: c.label, remove: to(c.next) }));
    if (s.q) listChips.push({ key: "word", label: s.q, remove: to(withChange(s, { q: "" })) });
    if (s.where) listChips.push({ key: "where", label: s.where, remove: to(withChange(s, { where: "" })) });
    publishListLink({ active: listChips.length > 0, ids: linkIds, chips: listChips, clear: to(clearedFilters(s)) });
  }, [path, linkView, linkIds, nowOptions, t, lang]);
  useEffect(() => resetListLink, []);

  const draftShown = useMemo(() => nowFacts.filter((f) => matches(f, draft)).length, [nowFacts, draft]);

  const sortSelect = (cls: string) => (
    <select className={cls} value={view.sort} aria-label={t.sort} onChange={(e) => go(withChange(view, { sort: e.target.value as SortKey }))}>
      {(["new", "apply", "pos"] as const).map((k) => (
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
  const vt = VIEW_TEXTS[lang];
  const body = (
    <JobItems
      entries={sel ? sel.entries : listItems.entries}
      view={listView}
      lang={lang}
      privateTest={listItems.privateTest || index?.privateTest === true}
      testPhoto={listItems.testPhoto}
      staffPictures={listItems.staffPictures}
      ats={listItems.ats || index?.ats || ""}
    />
  );

  return (
    <div className="jf-body" aria-busy={pending}>
      <aside className="jf-rail" aria-label={t.filters}>
        <Rail
          s={view}
          facts={nowFacts}
          options={nowOptions}
          t={t}
          onChange={go}
          isOpen={(g) => deskOpen[g]}
          onToggle={(g) => setDeskOpen((o) => ({ ...o, [g]: !o[g] }))}
          payCommitMode="blur"
          facetHrefs={facetHrefs}
        />
      </aside>

      <div className="jf-main">
        <div className="jf-pbar">
          <button type="button" className="jf-btn navy" onClick={openSheet} aria-haspopup="dialog">
            {t.filtersButton(chosen)}
          </button>
          <label className="jf-btn jf-sortbtn">
            <span aria-hidden="true">{t.sortShort[view.sort]}</span>
            {sortSelect("jf-sortover")}
          </label>
          {/* ORDER 693: on a tablet the switch stands right of the Filters button. */}
          {nowShown > 0 ? <ListViewSwitch view={listView} onChange={setListView} lang={lang} className="jv-vs-tab" /> : null}
        </div>

        <div className="jf-bar">
          <b>{t.jobs(nowShown)}</b>
          <span className="jf-grow" />
          <label className="jf-sortlabel">
            <span>{t.sort}</span>
            {sortSelect("jf-sel")}
          </label>
          <NavLink className="jf-btn" href={emailHref}>
            {t.email}
          </NavLink>
        </div>

        {chips.length > 0 ? (
          <div className="jf-chips">
            {chips.map((c) => (
              <button key={c.key} type="button" className="jf-chip" aria-label={t.remove(c.label)} onClick={() => go(c.next)}>
                {c.label}
              </button>
            ))}
          </div>
        ) : null}

        {nowShown === 0 ? null : (
          <div className="jv-tb">
            {listItems.lede ? <span className="jv-lede">{vt.withLocalEmployers}</span> : null}
            <ListViewSwitch view={listView} onChange={setListView} lang={lang} />
          </div>
        )}

        {nowShown === 0 ? <div className="jf-empty">{t.noMatch}</div> : body}

        {nowShown > 0 ? (
          // Approved 19 December 2026: one compact row (first, the pages round the current one, last) and one line below.
          <nav className="jf-pager" aria-label={t.pages}>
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
                <select className="jf-sel" value={view.per} onChange={(e) => go(withChange(view, { per: Number(e.target.value) }))}>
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
      </div>

      {sheet ? (
        <div className="jf-dim" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="jf-sheet" role="dialog" aria-modal="true" aria-label={t.filters} tabIndex={-1} ref={sheetRef}>
            <div className="jf-sheet-body">
              <Rail
                s={draft}
                facts={nowFacts}
                options={nowOptions}
                t={t}
                onChange={setDraft}
                isOpen={(g) => sheetGroup === g}
                onToggle={(g) => setSheetGroup((cur) => (cur === g ? null : g))}
                payCommitMode="input"
                facetHrefs={facetHrefs}
              />
            </div>
            <div className="jf-foot">
              <button type="button" className="jf-btn" onClick={() => setSheet(false)}>
                {t.close}
              </button>
              <button
                type="button"
                className="jf-btn gold"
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
    </div>
  );
}
