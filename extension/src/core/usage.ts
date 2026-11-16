import { localDateKey } from "./time";

export type UsageMap = Record<string, Record<string, number>>;

const KEPT_DAYS = 30;

export function usedSecondsOn(usage: UsageMap, localDate: string): number {
  const day = usage[localDate] ?? {};
  return Object.values(day).reduce((sum, seconds) => sum + seconds, 0);
}

export function addUsage(
  usage: UsageMap,
  localDate: string,
  domain: string,
  seconds: number,
): UsageMap {
  const next: UsageMap = { ...usage, [localDate]: { ...(usage[localDate] ?? {}) } };
  const day = next[localDate] ?? {};
  day[domain] = (day[domain] ?? 0) + seconds;
  next[localDate] = day;
  return pruneUsage(next, localDate);
}

export function pruneUsage(usage: UsageMap, today: string): UsageMap {
  const keys = Object.keys(usage).sort();
  if (keys.length <= KEPT_DAYS) return usage;
  const keep = new Set(keys.slice(-KEPT_DAYS));
  if (!keep.has(today)) {
    keep.delete(keys[keys.length - KEPT_DAYS] ?? "");
    keep.add(today);
  }
  const next: UsageMap = {};
  for (const key of keep) {
    const day = usage[key];
    if (day) next[key] = day;
  }
  return next;
}

export function todayKey(now: Date, timeZone: string): string {
  return localDateKey(now, timeZone);
}
