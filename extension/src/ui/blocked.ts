import { blockedHeading, blockedSource } from "../core/copy";
import type { AccessReason } from "../core/types";
import { openNewTab } from "../platform/tabs";

const params = new URLSearchParams(location.search);
const domain = (params.get("site") || "This site").replace(/^www\./, "");
const reason = (params.get("reason") || "site") as AccessReason;
const until = params.get("until");

const heading = document.querySelector("#heading");
const source = document.querySelector("#source");
const button = document.querySelector("#open");

if (heading) heading.textContent = blockedHeading(domain, reason, until);
if (source) source.textContent = blockedSource(params.get("locked") === "1");
if (button instanceof HTMLButtonElement) {
  button.textContent = "Open a new tab";
  button.addEventListener("click", () => openNewTab());
}
