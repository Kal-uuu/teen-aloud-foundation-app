// lib/dates.ts
// All "day" values in the app are local calendar dates in 'YYYY-MM-DD' form.
// Never derive them from toISOString(), which is UTC and shifts the day
// for anyone outside UTC.

export function toLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayLocalIso(): string {
  return toLocalIsoDate(new Date());
}

/** Parses 'YYYY-MM-DD' as local noon (safe from DST edges). */
export function parseLocalIsoDate(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

export function addDays(iso: string, days: number): string {
  const d = parseLocalIsoDate(iso);
  d.setDate(d.getDate() + days);
  return toLocalIsoDate(d);
}

/** Monday-first week containing the given date. */
export function getWeekDates(baseIso: string): string[] {
  const base = parseLocalIsoDate(baseIso);
  const dayOfWeek = base.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return Array.from({ length: 7 }, (_, idx) => addDays(baseIso, mondayOffset + idx));
}

/**
 * Next streak value when a quiet time is completed today.
 * Same day: unchanged. Consecutive day: +1. Gap (or first ever): 1.
 */
export function nextStreakValue(
  currentStreak: number,
  lastDate: string | null | undefined,
  today: string = todayLocalIso()
): number {
  if (lastDate === today) return Math.max(1, currentStreak);
  if (lastDate && lastDate === addDays(today, -1)) return Math.max(0, currentStreak) + 1;
  return 1;
}

/** Streak to display: drops to 0 once a full day has been missed. */
export function displayedStreak(
  currentStreak: number,
  lastDate: string | null | undefined,
  today: string = todayLocalIso()
): number {
  if (!lastDate) return 0;
  if (lastDate === today || lastDate === addDays(today, -1)) {
    return Math.max(0, currentStreak);
  }
  return 0;
}

export function timeOfDayGreeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
