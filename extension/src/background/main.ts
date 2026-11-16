import { evaluateAccess, globalBlockReason, resolveBlockedSites, secondsToAdd } from "../core/access";
import { limitStatus, ruleLines, timeLeftLabel } from "../core/copy";
import { uniqueDomains } from "../core/domain";
import { validatePolicy } from "../core/policy";
import { buildBlockRules } from "../core/rules";
import { minutesOfDay, weekdayKey } from "../core/time";
import { addUsage, todayKey, usedSecondsOn } from "../core/usage";
import keywords from "../shared/keywords.json";
import { alarmName, ensureAlarms } from "../platform/alarms";
import { fetchPolicy, pairDevice, pushEvents, pushUsage, unpairDevice } from "../platform/api";
import { applyDynamicRules } from "../platform/dnr";
import { notify } from "../platform/notify";
import { pinMatches } from "../platform/pin";
import { loadState, saveState, type PendingEvent, type PersistedState } from "../platform/storage";
import { activeHttpTab, openOptions } from "../platform/tabs";
import type { PopupState, RuntimeRequest, RuntimeResponse } from "../messages";

ensureAlarms();

chrome.runtime.onInstalled.addListener((details) => {
  ensureAlarms();
  void boot(details.reason === "install");
});

chrome.runtime.onStartup.addListener(() => {
  ensureAlarms();
  void boot(false);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  const name = alarmName(alarm);
  if (name === "tick") void onTick();
  if (name === "sync") void onSync();
});

chrome.tabs.onActivated.addListener(() => {
  void enforceFromStorage();
});

chrome.tabs.onUpdated.addListener((_tabId, info) => {
  if (info.status === "complete") void enforceFromStorage();
});

chrome.runtime.onMessage.addListener((message: RuntimeRequest, _sender, sendResponse) => {
  void handle(message)
    .then((response) => sendResponse(response))
    .catch((error: unknown) => {
      const text = error instanceof Error ? error.message : "Something went wrong";
      console.warn("[SafeSpace] message failed", text);
      sendResponse({ ok: false, error: text } satisfies RuntimeResponse);
    });
  return true;
});

async function boot(openOnboarding: boolean): Promise<void> {
  try {
    const state = await loadState();
    await enforce(state);
    if (openOnboarding) {
      await chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
    }
  } catch (error) {
    console.warn("[SafeSpace] boot failed", error);
  }
}

async function onTick(): Promise<void> {
  try {
    const state = await loadState();
    const now = new Date();
    const tab = await activeHttpTab();
    const userActive = now.getTime() - state.lastActivityAt < 60_000;
    const seconds = secondsToAdd({
      hasActiveHttpTab: Boolean(tab?.domain),
      userActive,
      audible: Boolean(tab?.audible),
    });
    let usage = state.usage;
    if (seconds > 0 && tab?.domain) {
      usage = addUsage(usage, todayKey(now, state.policy.timeZone), tab.domain, seconds);
    }
    const used = usedSecondsOn(usage, todayKey(now, state.policy.timeZone));
    const warnings = await maybeWarn(state, used, now);
    const next = { ...state, usage, ...warnings };
    await saveState({ usage, ...warnings });
    await enforce(next);
  } catch (error) {
    console.warn("[SafeSpace] tick failed", error);
  }
}

async function onSync(): Promise<void> {
  const state = await loadState();
  if (!state.deviceToken) return;
  try {
    const incognitoAllowed = await incognitoAccess();
    const fetched = await fetchPolicy(state.deviceToken, state.policyEtag, {
      extensionVersion: chrome.runtime.getManifest().version,
      incognitoAllowed,
      timeZone: state.policy.timeZone,
    });
    const policy = fetched.notModified ? state.policy : fetched.policy;
    if (!policy) throw new Error("The server sent rules SafeSpace could not read");
    await pushUsage(state.deviceToken, policy.timeZone, state.usage);
    await pushEvents(state.deviceToken, state.pendingEvents);
    await saveState({
      policy,
      mode: "parent",
      offline: false,
      policyEtag: fetched.etag,
      pendingEvents: [],
    });
    await enforce({ ...state, policy, mode: "parent", offline: false, pendingEvents: [] });
  } catch (error) {
    console.warn("[SafeSpace] sync failed", error);
    await saveState({ offline: true });
    await enforce(state);
  }
}

async function enforceFromStorage(): Promise<void> {
  try {
    await enforce(await loadState());
  } catch (error) {
    console.warn("[SafeSpace] could not apply rules", error);
  }
}

async function enforce(state: PersistedState): Promise<void> {
  const now = new Date();
  const used = usedSecondsOn(state.usage, todayKey(now, state.policy.timeZone));
  const pauseUntil = state.pauseUntil ? new Date(state.pauseUntil) : null;
  const focusSites = state.focus.active ? state.focus.blockedSites : [];
  const reason = globalBlockReason(state.policy, now, used, { pauseUntil, focusSites });
  const rules = buildBlockRules({
    blockedDomains: resolveBlockedSites(state.policy, focusSites),
    blockAllReason: reason,
    allowlist: uniqueDomains(state.policy.allowlist),
    blockedPageUrl: chrome.runtime.getURL("blocked.html"),
  });
  await applyDynamicRules(rules);
}

async function handle(message: RuntimeRequest): Promise<RuntimeResponse> {
  if (!message || typeof message !== "object" || !("type" in message)) {
    return { ok: false, error: "Unknown message" };
  }
  switch (message.type) {
    case "get-state":
      return { ok: true, state: await popupState() };
    case "reapply":
      await enforceFromStorage();
      return { ok: true, state: await popupState() };
    case "sync":
      await onSync();
      return { ok: true, state: await popupState() };
    case "tick":
      await onTick();
      return { ok: true, state: await popupState() };
    case "user-active":
      await saveState({ lastActivityAt: Date.now() });
      return { ok: true };
    case "get-keywords": {
      const state = await loadState();
      return {
        ok: true,
        keywords: {
          categories: keywords.categories,
          blur: state.policy.blur,
          locked: state.policy.locked,
          shareSnippets: state.policy.shareSnippets,
        },
      };
    }
    case "save-policy":
      return saveSelfPolicy(message.policy);
    case "set-blur":
      return saveSelfPolicy({ ...(await loadState()).policy, blur: message.enabled });
    case "start-focus":
      return startFocus(message.blockedSites);
    case "stop-focus":
      return stopFocus();
    case "pair":
      return pair(message.code);
    case "unpair":
      return unpair(message.pin);
    case "pause":
      return pause(message.pin, message.minutes);
    case "content-flag":
      return recordFlag(message);
    case "open-options":
      openOptions();
      return { ok: true };
    default:
      return { ok: false, error: "Unknown message" };
  }
}

async function saveSelfPolicy(policy: PersistedState["policy"]): Promise<RuntimeResponse> {
  const state = await loadState();
  if (state.mode === "parent" || state.policy.locked) {
    return { ok: false, error: "These rules are set by your parent" };
  }
  const valid = validatePolicy(policy);
  if (!valid) return { ok: false, error: "Those rules could not be saved" };
  await saveState({ policy: { ...valid, locked: false }, onboarded: true });
  await enforce({ ...state, policy: valid });
  return { ok: true, state: await popupState() };
}

async function startFocus(blockedSites: string[]): Promise<RuntimeResponse> {
  const state = await loadState();
  if (state.mode === "parent") return { ok: false, error: "Focus is managed by your parent" };
  const focus = { active: true, blockedSites: uniqueDomains(blockedSites) };
  await saveState({ focus });
  await enforce({ ...state, focus });
  return { ok: true, state: await popupState() };
}

async function stopFocus(): Promise<RuntimeResponse> {
  const state = await loadState();
  if (state.mode === "parent") return { ok: false, error: "Focus is managed by your parent" };
  const focus = { active: false, blockedSites: [] };
  await saveState({ focus });
  await enforce({ ...state, focus });
  return { ok: true, state: await popupState() };
}

async function pair(code: string): Promise<RuntimeResponse> {
  const token = await pairDevice(code.trim());
  await saveState({ deviceToken: token, mode: "parent", onboarded: true, policyEtag: null });
  await onSync();
  return { ok: true, state: await popupState() };
}

async function unpair(pin: string): Promise<RuntimeResponse> {
  const state = await loadState();
  const matches = await pinMatches(pin, state.policy.pinSalt, state.policy.pinHash);
  if (!matches) return { ok: false, error: "That PIN did not match" };
  if (state.deviceToken) {
    try {
      await unpairDevice(state.deviceToken);
    } catch (error) {
      console.warn("[SafeSpace] the server did not record the unpair", error);
    }
  }
  const policy = { ...state.policy, locked: false, pinHash: null, pinSalt: null, childName: null };
  await saveState({
    deviceToken: null,
    mode: "self",
    policy,
    offline: false,
    policyEtag: null,
  });
  await enforce({ ...state, mode: "self", policy, deviceToken: null });
  return { ok: true, state: await popupState() };
}

async function pause(pin: string, minutes: number): Promise<RuntimeResponse> {
  const state = await loadState();
  const matches = await pinMatches(pin, state.policy.pinSalt, state.policy.pinHash);
  if (!matches) return { ok: false, error: "That PIN did not match" };
  const until = new Date(Date.now() + Math.min(Math.max(minutes, 1), 60) * 60 * 1000).toISOString();
  await saveState({ pauseUntil: until });
  await enforce({ ...state, pauseUntil: until });
  return { ok: true, state: await popupState() };
}

async function recordFlag(
  message: Extract<RuntimeRequest, { type: "content-flag" }>,
): Promise<RuntimeResponse> {
  const state = await loadState();
  if (state.mode !== "parent") return { ok: true };
  const event: PendingEvent = {
    clientId: crypto.randomUUID(),
    category: message.category,
    severity: message.severity,
    domain: message.domain,
    occurredAt: new Date().toISOString(),
  };
  if (state.policy.shareSnippets && message.snippet) {
    event.snippet = message.snippet.slice(0, 200);
  }
  const pendingEvents = [...state.pendingEvents, event].slice(-200);
  await saveState({ pendingEvents });
  return { ok: true };
}

async function popupState(): Promise<PopupState> {
  const state = await loadState();
  const now = new Date();
  const used = usedSecondsOn(state.usage, todayKey(now, state.policy.timeZone));
  const sample = evaluateAccess(state.policy, "example.com", now, used, {
    pauseUntil: state.pauseUntil ? new Date(state.pauseUntil) : null,
    focusSites: state.focus.active ? state.focus.blockedSites : [],
  });
  return {
    mode: state.mode,
    childName: state.policy.childName,
    policy: state.policy,
    usedSecondsToday: used,
    timeLeftLabel: timeLeftLabel(used, state.policy.dailyLimitMinutes),
    status: state.offline
      ? "Can't reach SafeSpace right now. Your rules still apply. Trying again in 5 minutes"
      : sample.reason === "paused"
        ? "Paused with a parent PIN"
        : limitStatus(used, state.policy.dailyLimitMinutes),
    rules: ruleLines(state.policy, now),
    weekday: weekdayKey(now, state.policy.timeZone),
    nowMinute: minutesOfDay(now, state.policy.timeZone),
    quietHours: state.policy.quietHours[weekdayKey(now, state.policy.timeZone)] ?? [],
    focusActive: state.focus.active,
    offline: state.offline,
    locked: state.mode === "parent" || state.policy.locked,
  };
}

async function maybeWarn(
  state: PersistedState,
  usedSeconds: number,
  now: Date,
): Promise<Pick<PersistedState, "warnedForDate" | "warned15" | "warned5">> {
  const date = todayKey(now, state.policy.timeZone);
  let warned15 = state.warnedForDate === date ? state.warned15 : false;
  let warned5 = state.warnedForDate === date ? state.warned5 : false;
  const limit = state.policy.dailyLimitMinutes;
  if (limit <= 0) return { warnedForDate: date, warned15, warned5 };
  const remaining = limit * 60 - usedSeconds;
  if (remaining <= 5 * 60 && remaining > 0 && !warned5) {
    await notify("limit-5", "5 minutes left today", "Browsing stops when the daily limit is used");
    warned5 = true;
  } else if (remaining <= 15 * 60 && remaining > 5 * 60 && !warned15) {
    await notify("limit-15", "15 minutes left today", "Browsing stops when the daily limit is used");
    warned15 = true;
  }
  return { warnedForDate: date, warned15, warned5 };
}

function incognitoAccess(): Promise<boolean> {
  return new Promise((resolve) => {
    chrome.extension.isAllowedIncognitoAccess((allowed) => resolve(Boolean(allowed)));
  });
}
