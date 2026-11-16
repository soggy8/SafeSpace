export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export type TimeRange = {
  start: string;
  end: string;
};

export type QuietHours = Record<Weekday, TimeRange[]>;

export type Policy = {
  version: 1;
  timeZone: string;
  dailyLimitMinutes: number;
  blockedSites: string[];
  presets: Array<"social" | "games" | "video">;
  quietHours: QuietHours;
  blur: boolean;
  shareSnippets: boolean;
  allowlist: string[];
  locked: boolean;
  pinHash: string | null;
  pinSalt: string | null;
  childName: string | null;
};

export type FocusSession = {
  active: boolean;
  blockedSites: string[];
};

export type AccessReason =
  | "allowed"
  | "paused"
  | "blocked-site"
  | "focus"
  | "quiet-hours"
  | "daily-limit";

export type AccessDecision = {
  allowed: boolean;
  reason: AccessReason;
  endsAt: Date | null;
};

export type LocalOverrides = {
  focusSites?: string[];
  pauseUntil?: Date | null;
};

export type KeywordCategory = {
  id: string;
  severity: "low" | "medium" | "high";
  phrases: string[];
};

export type KeywordMatch = {
  category: string;
  severity: "low" | "medium" | "high";
  phrase: string;
};
