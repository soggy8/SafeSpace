import { hoursToRanges, rangesToHours } from "../core/hours";
import { defaultPolicy } from "../core/policy";
import { WEEKDAYS, type Policy, type Weekday } from "../core/types";
import { supportUrl } from "../env";
import type { RuntimeResponse } from "../messages";
import { send } from "./dom";

const form = document.querySelector("#policy");
const message = document.querySelector("#message");
const pairForm = document.querySelector("#pair");
const pinForm = document.querySelector("#pin");
const support = document.querySelector("#support");

if (support instanceof HTMLAnchorElement) {
  support.href = supportUrl;
  support.textContent = "Support SafeSpace";
}

void load();

async function load(): Promise<void> {
  const response = await send<RuntimeResponse>({ type: "get-state" });
  if (!response.ok || !response.state || !(form instanceof HTMLFormElement)) return;
  const policy = response.state.policy;
  setValue(form, "dailyLimitMinutes", String(policy.dailyLimitMinutes));
  setValue(form, "blockedSites", policy.blockedSites.join(", "));
  setValue(form, "allowlist", policy.allowlist.join(", "));
  setChecked(form, "blur", policy.blur);
  for (const preset of ["social", "games", "video"]) {
    setChecked(form, preset, policy.presets.includes(preset as Policy["presets"][number]));
  }
  const bedtime = rangesToHours(policy.quietHours.mon);
  setValue(form, "bedtimeStart", bedtime.includes(21) ? "21:00" : "");
  form.querySelectorAll("input, button, textarea").forEach((node) => {
    if (response.state?.locked && node instanceof HTMLElement) {
      if (node.id !== "pairCode" && node.id !== "pin" && node.id !== "pairSubmit" && node.id !== "pinSubmit") {
        if ("disabled" in node) (node as HTMLInputElement).disabled = response.state.locked;
      }
    }
  });
  const note = document.querySelector("#lockedNote");
  if (note) {
    note.textContent = response.state.locked
      ? "These rules are set by your parent. A PIN from the dashboard can pause them for 15 minutes."
      : "";
  }
}

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  void save();
});

pairForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  void pair();
});

pinForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  void pause();
});

async function save(): Promise<void> {
  if (!(form instanceof HTMLFormElement)) return;
  const current = await send<RuntimeResponse>({ type: "get-state" });
  if (!current.ok || !current.state) return;
  const bedtime = value(form, "bedtimeStart");
  const quiet = bedtime
    ? hoursToRanges(bedtimeHours(bedtime, value(form, "bedtimeEnd") || "07:00"))
    : [];
  const policy: Policy = {
    ...defaultPolicy(current.state.policy.timeZone),
    ...current.state.policy,
    dailyLimitMinutes: Number(value(form, "dailyLimitMinutes") || "120"),
    blockedSites: splitSites(value(form, "blockedSites")),
    allowlist: splitSites(value(form, "allowlist")),
    presets: ["social", "games", "video"].filter((preset) =>
      checked(form, preset),
    ) as Policy["presets"],
    blur: checked(form, "blur"),
    quietHours: weekdayQuiet(quiet),
    locked: false,
  };
  const response = await send<RuntimeResponse>({ type: "save-policy", policy });
  show(response.ok ? "Rules saved" : response.error);
}

async function pair(): Promise<void> {
  const code = document.querySelector("#pairCode");
  if (!(code instanceof HTMLInputElement)) return;
  const response = await send<RuntimeResponse>({ type: "pair", code: code.value });
  show(response.ok ? "Paired. Rules now come from the parent dashboard" : response.error);
  if (response.ok) await load();
}

async function pause(): Promise<void> {
  const pin = document.querySelector("#pin");
  if (!(pin instanceof HTMLInputElement)) return;
  const response = await send<RuntimeResponse>({ type: "pause", pin: pin.value, minutes: 15 });
  show(response.ok ? "Paused for 15 minutes" : response.error);
}

function bedtimeHours(start: string, end: string): number[] {
  const from = Number(start.slice(0, 2));
  const to = Number(end.slice(0, 2));
  const hours: number[] = [];
  if (Number.isNaN(from) || Number.isNaN(to)) return hours;
  let hour = from;
  for (let step = 0; step < 24 && hour !== to; step += 1) {
    hours.push(hour);
    hour = (hour + 1) % 24;
  }
  return hours;
}

function weekdayQuiet(ranges: ReturnType<typeof hoursToRanges>): Policy["quietHours"] {
  const quiet = {} as Policy["quietHours"];
  for (const day of WEEKDAYS) quiet[day as Weekday] = ranges;
  return quiet;
}

function show(text: string): void {
  if (message) message.textContent = text;
}

function value(formElement: HTMLFormElement, name: string): string {
  const field = formElement.elements.namedItem(name);
  return field instanceof HTMLInputElement ? field.value.trim() : "";
}

function setValue(formElement: HTMLFormElement, name: string, next: string): void {
  const field = formElement.elements.namedItem(name);
  if (field instanceof HTMLInputElement) field.value = next;
}

function checked(formElement: HTMLFormElement, name: string): boolean {
  const field = formElement.elements.namedItem(name);
  return field instanceof HTMLInputElement ? field.checked : false;
}

function setChecked(formElement: HTMLFormElement, name: string, next: boolean): void {
  const field = formElement.elements.namedItem(name);
  if (field instanceof HTMLInputElement) field.checked = next;
}

function splitSites(valueText: string): string[] {
  return valueText
    .split(",")
    .map((site) => site.trim())
    .filter(Boolean);
}
