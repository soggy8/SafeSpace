import { minutesOfDay, parseClock } from "./time";
import type { TimeRange } from "./types";

export function isMinuteInRange(minute: number, range: TimeRange): boolean {
  const start = parseClock(range.start);
  const end = parseClock(range.end);
  if (start === null || end === null || start === end) return false;
  if (start < end) return minute >= start && minute < end;
  return minute >= start || minute < end;
}

export function isQuietAt(now: Date, timeZone: string, ranges: TimeRange[]): boolean {
  const minute = minutesOfDay(now, timeZone);
  return ranges.some((range) => isMinuteInRange(minute, range));
}

export function quietRangeEnd(now: Date, timeZone: string, ranges: TimeRange[]): Date | null {
  const minute = minutesOfDay(now, timeZone);
  for (const range of ranges) {
    if (!isMinuteInRange(minute, range)) continue;
    const end = parseClock(range.end);
    const start = parseClock(range.start);
    if (end === null || start === null) return null;
    const endsTomorrow = start > end && minute >= start;
    const base = endsTomorrow ? new Date(now.getTime() + 24 * 60 * 60 * 1000) : now;
    return clockOnDate(base, timeZone, end);
  }
  return null;
}

function clockOnDate(now: Date, timeZone: string, minuteOfDay: number): Date {
  const target = minuteOfDay >= 24 * 60 ? 24 * 60 : minuteOfDay;
  let timestamp = now.getTime();
  const current = minutesOfDay(now, timeZone);
  const delta = target - current;
  timestamp += delta * 60 * 1000;
  return new Date(timestamp);
}
