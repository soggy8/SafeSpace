import { rangesToHours } from "../core/hours";
import type { TimeRange } from "../core/types";
import { el } from "./dom";

export function renderTodayRow(
  host: HTMLElement,
  ranges: TimeRange[],
  nowMinute: number,
): void {
  host.replaceChildren();
  const quiet = new Set(rangesToHours(ranges));
  const nowHour = Math.floor(nowMinute / 60);
  for (let hour = 0; hour < 24; hour += 1) {
    const cell = el("div", { className: quiet.has(hour) ? "week-cell blocked" : "week-cell" });
    if (hour === nowHour) cell.classList.add("now");
    cell.title = `${String(hour).padStart(2, "0")}:00`;
    host.append(cell);
  }
}
