import { defaultPolicy } from "../core/policy";
import type { RuntimeResponse } from "../messages";
import { send } from "./dom";

const choice = document.querySelector("#choice");
const selfForm = document.querySelector("#self");
const pairForm = document.querySelector("#pair");
const message = document.querySelector("#message");

choice?.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest("button[data-choice]");
  if (!(button instanceof HTMLButtonElement)) return;
  selfForm?.toggleAttribute("hidden", button.dataset.choice !== "self");
  pairForm?.toggleAttribute("hidden", button.dataset.choice !== "parent");
});

selfForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  void saveSelf();
});

pairForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  void pair();
});

async function saveSelf(): Promise<void> {
  const limit = document.querySelector("#limit");
  const sites = document.querySelector("#sites");
  const state = await send<RuntimeResponse>({ type: "get-state" });
  if (!state.ok || !state.state) return;
  const policy = defaultPolicy(state.state.policy.timeZone);
  policy.dailyLimitMinutes = limit instanceof HTMLInputElement ? Number(limit.value || "120") : 120;
  policy.blockedSites =
    sites instanceof HTMLInputElement
      ? sites.value
          .split(",")
          .map((site) => site.trim())
          .filter(Boolean)
      : [];
  const response = await send<RuntimeResponse>({ type: "save-policy", policy });
  if (!response.ok) {
    show(response.error);
    return;
  }
  location.href = chrome.runtime.getURL("options.html");
}

async function pair(): Promise<void> {
  const code = document.querySelector("#code");
  if (!(code instanceof HTMLInputElement)) return;
  const response = await send<RuntimeResponse>({ type: "pair", code: code.value });
  if (!response.ok) {
    show(response.error);
    return;
  }
  location.href = chrome.runtime.getURL("options.html");
}

function show(text: string): void {
  if (message) message.textContent = text;
}
