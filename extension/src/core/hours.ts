import { WEEKDAYS, type QuietHours, type TimeRange, type Weekday } from "./types";

export function hoursToRanges(hours: number[]): TimeRange[] {
  const set = new Set(hours.filter((hour) => hour >= 0 && hour <= 23));
  if (set.size === 0) return [];
  const runs: Array<[number, number]> = [];
  let start: number | null = null;
  for (let hour = 0; hour < 24; hour += 1) {
    if (set.has(hour) && start === null) start = hour;
    else if (!set.has(hour) && start !== null) {
      runs.push([start, hour]);
      start = null;
    }
  }
  if (start !== null) runs.push([start, 24]);
  if (runs.length >= 2 && runs[0]?.[0] === 0 && runs[runs.length - 1]?.[1] === 24) {
    const first = runs.shift();
    const last = runs.pop();
    if (first && last) runs.push([last[0], first[1]]);
  }
  return runs.map(([from, to]) => ({
    start: clock(from),
    end: clock(to),
  }));
}

export function rangesToHours(ranges: TimeRange[]): number[] {
  const hours = new Set<number>();
  for (const range of ranges) {
    const start = Number(range.start.slice(0, 2));
    const end = Number(range.end.slice(0, 2));
    if (Number.isNaN(start) || Number.isNaN(end)) continue;
    if (start < end) {
      for (let hour = start; hour < end; hour += 1) hours.add(hour);
    } else if (start > end) {
      for (let hour = start; hour < 24; hour += 1) hours.add(hour);
      for (let hour = 0; hour < end; hour += 1) hours.add(hour);
    }
  }
  return [...hours].sort((a, b) => a - b);
}

export function quietHoursFromGrid(grid: Record<Weekday, number[]>): QuietHours {
  const quietHours = {} as QuietHours;
  for (const day of WEEKDAYS) {
    quietHours[day] = hoursToRanges(grid[day] ?? []);
  }
  return quietHours;
}

function clock(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}
