import { WEEKDAYS, type Policy, type QuietHours, type Weekday } from "./types";

export function emptyQuietHours(): QuietHours {
  return { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
}

export function defaultPolicy(timeZone: string): Policy {
  return {
    version: 1,
    timeZone,
    dailyLimitMinutes: 120,
    blockedSites: [],
    presets: [],
    quietHours: emptyQuietHours(),
    blur: true,
    shareSnippets: false,
    allowlist: [],
    locked: false,
    pinHash: null,
    pinSalt: null,
    childName: null,
  };
}

export function validatePolicy(input: unknown): Policy | null {
  if (!input || typeof input !== "object") return null;
  const value = input as Record<string, unknown>;
  if (value.version !== 1) return null;
  if (typeof value.timeZone !== "string" || value.timeZone.length === 0) return null;
  if (!isLimit(value.dailyLimitMinutes)) return null;
  if (!isStringList(value.blockedSites) || !isStringList(value.allowlist)) return null;
  if (!isPresetList(value.presets)) return null;
  if (typeof value.blur !== "boolean" || typeof value.shareSnippets !== "boolean") return null;
  if (typeof value.locked !== "boolean") return null;
  if (!isOptionalString(value.pinHash) || !isOptionalString(value.pinSalt)) return null;
  if (!isOptionalString(value.childName)) return null;
  const quietHours = normalizeQuietHours(value.quietHours);
  if (!quietHours) return null;
  return {
    version: 1,
    timeZone: value.timeZone,
    dailyLimitMinutes: value.dailyLimitMinutes,
    blockedSites: value.blockedSites,
    presets: value.presets,
    quietHours,
    blur: value.blur,
    shareSnippets: value.shareSnippets,
    allowlist: value.allowlist,
    locked: value.locked,
    pinHash: value.pinHash,
    pinSalt: value.pinSalt,
    childName: value.childName,
  };
}

function normalizeQuietHours(input: unknown): QuietHours | null {
  if (!input || typeof input !== "object") return null;
  const source = input as Record<string, unknown>;
  const quietHours = emptyQuietHours();
  for (const day of WEEKDAYS) {
    const ranges = source[day];
    if (!Array.isArray(ranges)) return null;
    const parsed = [];
    for (const range of ranges) {
      if (!range || typeof range !== "object") return null;
      const item = range as Record<string, unknown>;
      if (typeof item.start !== "string" || typeof item.end !== "string") return null;
      if (!/^\d{2}:\d{2}$/.test(item.start) || !/^\d{2}:\d{2}$/.test(item.end)) return null;
      parsed.push({ start: item.start, end: item.end });
    }
    quietHours[day as Weekday] = parsed;
  }
  return quietHours;
}

function isLimit(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 24 * 60;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPresetList(value: unknown): value is Policy["presets"] {
  return (
    Array.isArray(value) &&
    value.every((item) => item === "social" || item === "games" || item === "video")
  );
}

function isOptionalString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}
