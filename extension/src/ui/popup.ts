import type { PopupState, RuntimeResponse } from "../messages";
import { clear, el, send } from "./dom";
import { renderTodayRow } from "./week";

const mode = document.querySelector("#mode");
const today = document.querySelector("#today");
const timeLeft = document.querySelector("#timeLeft");
const status = document.querySelector("#status");
const rules = document.querySelector("#rules");
const action = document.querySelector("#action");
const error = document.querySelector("#error");

void render();

async function render(): Promise<void> {
  try {
    const response = await send<RuntimeResponse>({ type: "get-state" });
    if (!response.ok || !response.state) throw new Error(response.ok ? "No state" : response.error);
    paint(response.state);
  } catch (err) {
    if (error) error.textContent = err instanceof Error ? err.message : "Could not load SafeSpace";
  }
}

function paint(state: PopupState): void {
  if (mode) {
    mode.textContent =
      state.mode === "parent"
        ? `Managed by ${state.childName ?? "your parent"}'s parent`
        : "Self mode";
  }
  if (today) renderTodayRow(today as HTMLElement, state.quietHours, state.nowMinute);
  if (timeLeft) timeLeft.textContent = state.timeLeftLabel;
  if (status) status.textContent = state.status;
  if (rules) {
    clear(rules);
    for (const line of state.rules) {
      rules.append(el("li", { text: line }));
    }
  }
  if (action instanceof HTMLButtonElement) {
    action.textContent = state.locked ? "Open settings" : state.focusActive ? "Stop focus" : "Start focus";
    action.onclick = () => void onAction(state);
  }
}

async function onAction(state: PopupState): Promise<void> {
  if (error) error.textContent = "";
  try {
    if (state.locked) {
      await send({ type: "open-options" });
      return;
    }
    const response = await send<RuntimeResponse>(
      state.focusActive
        ? { type: "stop-focus" }
        : { type: "start-focus", blockedSites: state.policy.blockedSites },
    );
    if (!response.ok) throw new Error(response.error);
    if (response.state) paint(response.state);
  } catch (err) {
    if (error) error.textContent = err instanceof Error ? err.message : "Could not update focus";
  }
}
