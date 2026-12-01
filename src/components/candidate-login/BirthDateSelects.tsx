"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * A DATE OF BIRTH AS DAY, MONTH AND YEAR (1 December 2026).
 *
 * The three doors that ask it used the browser's date field. On a phone that
 * opens a calendar on today's month with every later day greyed out, and the
 * way to a year decades back is a small heading most people never find: a
 * recruiter reported candidates who could not give their date at all. Three
 * lists cannot be opened wrong. RecOS asks it the same way after sign-in.
 *
 * The value stays what the doors already send: YYYY-MM-DD once all three parts
 * are chosen, "" until then.
 */

export type BirthParts = { day: string; month: string; year: string };

const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  no: ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"],
} as const;
const PART_LABELS = { en: ["Day", "Month", "Year"], no: ["Dag", "Måned", "År"] } as const;

/** How many years back the list goes, and the youngest year it offers. */
const YEARS_BACK = 100;
const YOUNGEST_AGE_LISTED = 15;

export function partsFromIso(iso: string): BirthParts {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? { year: m[1], month: String(Number(m[2])), day: String(Number(m[3])) } : { day: "", month: "", year: "" };
}

/** Days the chosen month has; 31 until the month is known, 29 for a February without a year. */
export function daysInChosenMonth(parts: BirthParts): number {
  const month = Number(parts.month);
  if (!month) return 31;
  const year = Number(parts.year) || 2000;
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** YYYY-MM-DD when the three parts make a real date, otherwise "". */
export function isoFromParts(parts: BirthParts): string {
  if (!parts.day || !parts.month || !parts.year) return "";
  if (Number(parts.day) > daysInChosenMonth(parts)) return "";
  return `${parts.year}-${parts.month.padStart(2, "0")}-${parts.day.padStart(2, "0")}`;
}

/** A part changed: a day the new month does not have is cleared, so no impossible date is ever sent. */
export function withPart(parts: BirthParts, change: Partial<BirthParts>): BirthParts {
  const next = { ...parts, ...change };
  return Number(next.day) > daysInChosenMonth(next) ? { ...next, day: "" } : next;
}

export function birthYears(thisYear: number): string[] {
  return Array.from({ length: YEARS_BACK - YOUNGEST_AGE_LISTED + 1 }, (_, i) => String(thisYear - YOUNGEST_AGE_LISTED - i));
}

export function BirthDateSelects({
  id,
  value,
  onChange,
  lang = "en",
  className,
  selectClassName,
  disabled,
}: {
  /** The day list carries this id, so the field's label opens it. */
  id: string;
  value: string;
  onChange: (iso: string) => void;
  lang?: "en" | "no";
  className?: string;
  selectClassName?: string;
  disabled?: boolean;
}) {
  const [parts, setParts] = useState<BirthParts>(() => partsFromIso(value));
  // The form cleared or filled the value from outside: follow it.
  useEffect(() => {
    setParts((current) => (isoFromParts(current) === value ? current : partsFromIso(value)));
  }, [value]);

  const years = useMemo(() => birthYears(new Date().getFullYear()), []);
  const days = daysInChosenMonth(parts);
  const [dayLabel, monthLabel, yearLabel] = PART_LABELS[lang];

  function change(patch: Partial<BirthParts>) {
    const next = withPart(parts, patch);
    setParts(next);
    onChange(isoFromParts(next));
  }

  return (
    <div className={className} data-birth-date>
      <select id={id} aria-label={dayLabel} autoComplete="bday-day" className={selectClassName} value={parts.day} disabled={disabled} onChange={(e) => change({ day: e.target.value })}>
        <option value="">{dayLabel}</option>
        {Array.from({ length: days }, (_, i) => String(i + 1)).map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <select id={`${id}-month`} aria-label={monthLabel} autoComplete="bday-month" className={selectClassName} value={parts.month} disabled={disabled} onChange={(e) => change({ month: e.target.value })}>
        <option value="">{monthLabel}</option>
        {MONTHS[lang].map((name, i) => (
          <option key={name} value={String(i + 1)}>
            {name}
          </option>
        ))}
      </select>
      <select id={`${id}-year`} aria-label={yearLabel} autoComplete="bday-year" className={selectClassName} value={parts.year} disabled={disabled} onChange={(e) => change({ year: e.target.value })}>
        <option value="">{yearLabel}</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}
