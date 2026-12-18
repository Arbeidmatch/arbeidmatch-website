// The Start key fact is free text from RecOS ("ASAP", "January 2027") and
// sometimes an ISO date. A visitor sees every date as dd.mm.yyyy; any text
// that is not exactly an ISO date is returned as it was written.
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export function startDateText(text: string): string {
  const trimmed = text.trim();
  const m = ISO_DATE.exec(trimmed);
  if (!m) return trimmed;
  const [, year, month, day] = m;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const real = date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day);
  return real ? `${day}.${month}.${year}` : trimmed;
}
