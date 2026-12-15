// utils/localDate.ts

/**
 * 'YYYY-MM-DD' for the given date in the device's local time zone.
 *
 * Don't use `date.toISOString().split('T')[0]` for this: that is the UTC day,
 * which is wrong for part of every day outside UTC (e.g. 8 PM in New York is
 * already "tomorrow" in UTC), so notes and streaks would land on the wrong day.
 */
export function toLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
