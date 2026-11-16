import type { Policy } from "./core/types";

export type RuntimeRequest =
  | { type: "get-state" }
  | { type: "reapply" }
  | { type: "sync" }
  | { type: "tick" }
  | { type: "user-active" }
  | { type: "save-policy"; policy: Policy }
  | { type: "start-focus"; blockedSites: string[] }
  | { type: "stop-focus" }
  | { type: "set-blur"; enabled: boolean }
  | { type: "pair"; code: string }
  | { type: "unpair"; pin: string }
  | { type: "pause"; pin: string; minutes: number }
  | { type: "content-flag"; category: string; severity: "low" | "medium" | "high"; domain: string; snippet?: string }
  | { type: "get-keywords" }
  | { type: "open-options" };

export type PopupState = {
  mode: "self" | "parent";
  childName: string | null;
  policy: Policy;
  usedSecondsToday: number;
  timeLeftLabel: string;
  status: string;
  rules: string[];
  weekday: string;
  nowMinute: number;
  quietHours: Array<{ start: string; end: string }>;
  focusActive: boolean;
  offline: boolean;
  locked: boolean;
};

export type RuntimeResponse =
  | { ok: true; state?: PopupState; keywords?: unknown }
  | { ok: false; error: string };
