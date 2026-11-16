import { defaultPolicy } from "../core/policy";
import type { FocusSession, Policy } from "../core/types";
import type { UsageMap } from "../core/usage";

export const SCHEMA_VERSION = 1;

export type PersistedState = {
  schemaVersion: number;
  onboarded: boolean;
  mode: "self" | "parent";
  deviceToken: string | null;
  policy: Policy;
  usage: UsageMap;
  focus: FocusSession;
  pauseUntil: string | null;
  lastActivityAt: number;
  warnedForDate: string | null;
  warned15: boolean;
  warned5: boolean;
  offline: boolean;
  policyEtag: string | null;
  pendingEvents: PendingEvent[];
};

export type PendingEvent = {
  clientId: string;
  category: string;
  severity: "low" | "medium" | "high";
  domain: string;
  occurredAt: string;
  snippet?: string;
};

export async function loadState(): Promise<PersistedState> {
  const stored = await chrome.storage.local.get(null);
  if (stored.schemaVersion !== SCHEMA_VERSION) {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const initial = freshState(timeZone);
    await chrome.storage.local.set(initial);
    return initial;
  }
  return stored as PersistedState;
}

export async function saveState(patch: Partial<PersistedState>): Promise<void> {
  await chrome.storage.local.set(patch);
}

function freshState(timeZone: string): PersistedState {
  return {
    schemaVersion: SCHEMA_VERSION,
    onboarded: false,
    mode: "self",
    deviceToken: null,
    policy: defaultPolicy(timeZone),
    usage: {},
    focus: { active: false, blockedSites: [] },
    pauseUntil: null,
    lastActivityAt: 0,
    warnedForDate: null,
    warned15: false,
    warned5: false,
    offline: false,
    policyEtag: null,
    pendingEvents: [],
  };
}
