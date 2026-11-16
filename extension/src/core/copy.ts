import { formatClock, minutesOfDay, weekdayKey } from "./time";
import type { AccessReason, Policy } from "./types";

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.floor(totalSeconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours > 0) return `${hours}h ${String(rest).padStart(2, "0")}m`;
  return `${rest}m`;
}

export function timeLeftLabel(usedSeconds: number, limitMinutes: number): string {
  const remaining = Math.max(0, limitMinutes * 60 - usedSeconds);
  return formatDuration(remaining);
}

export function limitStatus(usedSeconds: number, limitMinutes: number): string {
  if (limitMinutes <= 0) return "No daily limit";
  const remainingMinutes = limitMinutes - Math.floor(usedSeconds / 60);
  if (remainingMinutes <= 0) {
    return `Today's ${formatDuration(limitMinutes * 60)} are used. Browsing opens again tomorrow at 00:00`;
  }
  if (remainingMinutes <= 15) return `${remainingMinutes} minutes left today`;
  return `${formatDuration(remainingMinutes * 60)} left today`;
}

export function blockedHeading(domain: string, reason: AccessReason, until: string | null): string {
  const host = domain || "This site";
  if (reason === "daily-limit") {
    return until ? `${host} is off until ${until}` : `${host} is off until 00:00`;
  }
  if (reason === "quiet-hours" && until) return `${host} is off until ${until}`;
  if (reason === "focus") return `${host} is off during focus`;
  return `${host} is off`;
}

export function blockedSource(locked: boolean): string {
  return locked ? "Set by your parent" : "Set by you";
}

export function ruleLines(policy: Policy, now: Date): string[] {
  const lines: string[] = [];
  if (policy.dailyLimitMinutes > 0) {
    lines.push(`Daily limit ${policy.dailyLimitMinutes} minutes`);
  }
  const ranges = policy.quietHours[weekdayKey(now, policy.timeZone)] ?? [];
  if (ranges.length > 0) {
    lines.push(
      `Quiet hours ${ranges.map((range) => `${range.start}-${range.end}`).join(", ")}`,
    );
  }
  const sites = [...policy.blockedSites];
  if (policy.presets.length > 0) sites.push(...policy.presets);
  if (sites.length > 0) lines.push(`Blocked ${sites.join(", ")}`);
  if (policy.blur) lines.push("Blur harmful words");
  return lines;
}

export function clockLabel(now: Date, timeZone: string): string {
  return formatClock(minutesOfDay(now, timeZone));
}
