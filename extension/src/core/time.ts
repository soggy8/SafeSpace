import type { Weekday } from "./types";

const WEEKDAY_BY_SHORT: Record<string, Weekday> = {
  Mon: "mon",
  Tue: "tue",
  Wed: "wed",
  Thu: "thu",
  Fri: "fri",
  Sat: "sat",
  Sun: "sun",
};

export function localDateKey(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = part(parts, "year");
  const month = part(parts, "month");
  const day = part(parts, "day");
  return `${year}-${month}-${day}`;
}

export function weekdayKey(now: Date, timeZone: string): Weekday {
  const short = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(now);
  return WEEKDAY_BY_SHORT[short] ?? "mon";
}

export function minutesOfDay(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  let hour = Number(part(parts, "hour"));
  const minute = Number(part(parts, "minute"));
  if (hour === 24) hour = 0;
  return hour * 60 + minute;
}

export function parseClock(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour === 24 && minute === 0) return 24 * 60;
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function formatClock(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, totalMinutes));
  const hour = Math.floor(clamped / 60);
  const minute = clamped % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function nextLocalMidnight(now: Date, timeZone: string): Date {
  const key = localDateKey(now, timeZone);
  let timestamp = now.getTime() + 60 * 1000;
  const limit = now.getTime() + 26 * 60 * 60 * 1000;
  while (localDateKey(new Date(timestamp), timeZone) === key && timestamp < limit) {
    timestamp += 15 * 60 * 1000;
  }
  while (localDateKey(new Date(timestamp - 60 * 1000), timeZone) !== key) {
    timestamp -= 60 * 1000;
  }
  return new Date(timestamp);
}

export function dateAtMinutes(now: Date, timeZone: string, minuteOfDay: number): Date {
  const midnight = nextLocalMidnight(new Date(now.getTime() - 24 * 60 * 60 * 1000), timeZone);
  const todayKey = localDateKey(now, timeZone);
  let cursor = midnight.getTime();
  if (localDateKey(new Date(cursor), timeZone) !== todayKey) {
    cursor = nextLocalMidnight(new Date(now.getTime() - 36 * 60 * 60 * 1000), timeZone).getTime();
  }
  const target = minuteOfDay >= 24 * 60 ? 24 * 60 - 1 : minuteOfDay;
  let timestamp = cursor;
  while (minutesOfDay(new Date(timestamp), timeZone) < target) {
    timestamp += 60 * 1000;
  }
  return new Date(timestamp);
}

function part(parts: Intl.DateTimeFormatPart[], type: string): string {
  return parts.find((item) => item.type === type)?.value ?? "00";
}
