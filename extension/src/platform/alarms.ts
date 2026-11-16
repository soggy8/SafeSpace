const TICK = "tick";
const SYNC = "sync";

export function ensureAlarms(): void {
  chrome.alarms.create(TICK, { periodInMinutes: 1 });
  chrome.alarms.create(SYNC, { periodInMinutes: 5 });
}

export function alarmName(alarm: chrome.alarms.Alarm): "tick" | "sync" | "other" {
  if (alarm.name === TICK) return "tick";
  if (alarm.name === SYNC) return "sync";
  return "other";
}
