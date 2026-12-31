/**
 * Helpers for the home screen, which changes with the week:
 * picks still open -> games pending -> everything settled.
 */

import { getWeekNumber, todayET, weekEnd } from '@/lib/utils/format';

export const REGULAR_PICKS_PER_WEEK = 3;

/** Points a pick pays if it wins. Mirrors calculatePointsAwarded in lib/db/queries.ts. */
export function pickValue(oddsLocked: number, isKingLock: boolean): number {
  return Math.round(Math.max(0, oddsLocked) * (isKingLock ? 2 : 1));
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/** Time left until the week closes at midnight Eastern, as a short string like "2d 5h" or "3h 12m". */
export function timeUntilWeekCloses(now: Date = new Date()): string {
  const clock = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  const daysAfterToday = Math.round((weekEnd(getWeekNumber(now)) - Date.parse(todayET(now))) / 86400000);
  const left = (daysAfterToday + 1) * 1440 - Number(clock.hour) * 60 - Number(clock.minute);

  const d = Math.floor(left / 1440);
  const h = Math.floor((left % 1440) / 60);
  const m = left % 60;
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}
