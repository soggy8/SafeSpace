import { isDomainBlocked, normalizeDomain, uniqueDomains } from "./domain";
import { sitesForPresets } from "./presets";
import { isQuietAt, quietRangeEnd } from "./schedule";
import { nextLocalMidnight, weekdayKey } from "./time";
import type { AccessDecision, LocalOverrides, Policy } from "./types";

export function resolveBlockedSites(policy: Policy, focusSites: string[] = []): string[] {
  const presetSites = sitesForPresets(policy.presets);
  return uniqueDomains([...policy.blockedSites, ...presetSites, ...focusSites]);
}

export function evaluateAccess(
  policy: Policy,
  domain: string,
  now: Date,
  usedSecondsToday: number,
  local: LocalOverrides = {},
): AccessDecision {
  if (local.pauseUntil && local.pauseUntil.getTime() > now.getTime()) {
    return { allowed: true, reason: "paused", endsAt: local.pauseUntil };
  }

  const host = normalizeDomain(domain);
  if (!host) return { allowed: true, reason: "allowed", endsAt: null };

  const allowlist = uniqueDomains(policy.allowlist);
  if (isDomainBlocked(host, allowlist)) {
    return { allowed: true, reason: "allowed", endsAt: null };
  }

  const limitSeconds = policy.dailyLimitMinutes * 60;
  if (policy.dailyLimitMinutes > 0 && usedSecondsToday >= limitSeconds) {
    return {
      allowed: false,
      reason: "daily-limit",
      endsAt: nextLocalMidnight(now, policy.timeZone),
    };
  }

  const ranges = policy.quietHours[weekdayKey(now, policy.timeZone)] ?? [];
  if (isQuietAt(now, policy.timeZone, ranges)) {
    return {
      allowed: false,
      reason: "quiet-hours",
      endsAt: quietRangeEnd(now, policy.timeZone, ranges),
    };
  }

  const focus = uniqueDomains(local.focusSites ?? []);
  if (isDomainBlocked(host, focus)) {
    return { allowed: false, reason: "focus", endsAt: null };
  }

  const blocked = resolveBlockedSites(policy);
  if (isDomainBlocked(host, blocked)) {
    return { allowed: false, reason: "blocked-site", endsAt: null };
  }

  return { allowed: true, reason: "allowed", endsAt: null };
}

export function globalBlockReason(
  policy: Policy,
  now: Date,
  usedSecondsToday: number,
  local: LocalOverrides = {},
): "daily-limit" | "quiet-hours" | null {
  if (local.pauseUntil && local.pauseUntil.getTime() > now.getTime()) return null;
  const limitSeconds = policy.dailyLimitMinutes * 60;
  if (policy.dailyLimitMinutes > 0 && usedSecondsToday >= limitSeconds) return "daily-limit";
  const ranges = policy.quietHours[weekdayKey(now, policy.timeZone)] ?? [];
  if (isQuietAt(now, policy.timeZone, ranges)) return "quiet-hours";
  return null;
}

export function secondsToAdd(input: {
  hasActiveHttpTab: boolean;
  userActive: boolean;
  audible: boolean;
}): number {
  if (!input.hasActiveHttpTab) return 0;
  if (!input.userActive && !input.audible) return 0;
  return 60;
}
