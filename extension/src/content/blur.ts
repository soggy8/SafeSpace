import { findMatches, highestSeverity } from "../core/matcher";
import type { KeywordCategory } from "../core/types";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEXTAREA",
  "INPUT",
  "OPTION",
  "CODE",
  "PRE",
  "KBD",
  "SAMP",
]);

type KeywordPayload = {
  categories: KeywordCategory[];
  blur: boolean;
  locked: boolean;
  shareSnippets: boolean;
};

let settings: KeywordPayload | null = null;
let observer: MutationObserver | null = null;
const reported = new Set<string>();

void init();

async function init(): Promise<void> {
  chrome.runtime.onMessage.addListener((message: { type?: string }) => {
    if (message?.type === "keywords-updated") void refresh();
  });
  await refresh();
}

async function refresh(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({ type: "get-keywords" });
    if (!response?.ok) return;
    settings = response.keywords as KeywordPayload;
    if (!settings.blur || settings.categories.length === 0) {
      observer?.disconnect();
      return;
    }
    if (document.body) scan(document.body);
    observe();
  } catch (error) {
    console.warn("[SafeSpace] could not load word list", error);
  }
}

function observe(): void {
  if (observer || !document.body) return;
  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "characterData" && mutation.target.parentElement) {
        maskText(mutation.target);
      }
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) maskText(node);
        else if (node instanceof HTMLElement) scan(node);
      });
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function scan(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    maskText(node);
    return;
  }
  if (!(node instanceof HTMLElement)) return;
  if (SKIP_TAGS.has(node.tagName) || node.classList.contains("safespace-blur")) return;
  const children = Array.from(node.childNodes);
  for (const child of children) scan(child);
}

function maskText(node: Node): void {
  if (!settings?.blur || node.nodeType !== Node.TEXT_NODE || !node.textContent || !node.parentElement) {
    return;
  }
  if (SKIP_TAGS.has(node.parentElement.tagName)) return;
  if (node.parentElement.classList.contains("safespace-blur")) return;
  const matches = findMatches(node.textContent, settings.categories);
  if (matches.length === 0) return;
  const pattern = phraseRegex(matches.map((match) => match.phrase));
  if (!pattern) return;
  const text = node.textContent;
  const fragment = document.createDocumentFragment();
  let cursor = 0;
  for (const found of text.matchAll(pattern)) {
    const index = found.index ?? 0;
    const word = found[0];
    if (index > cursor) fragment.append(document.createTextNode(text.slice(cursor, index)));
    const span = document.createElement("span");
    span.className = "safespace-blur";
    span.textContent = settings.locked ? "Hidden" : word;
    if (!settings.locked) span.title = word;
    fragment.append(span);
    cursor = index + word.length;
    report(matches, word);
  }
  if (cursor < text.length) fragment.append(document.createTextNode(text.slice(cursor)));
  node.parentNode?.replaceChild(fragment, node);
}

function report(matches: ReturnType<typeof findMatches>, word: string): void {
  if (!settings) return;
  const domain = location.hostname;
  const top = matches[0];
  if (!top) return;
  const key = `${top.category}:${domain}`;
  if (reported.has(key)) return;
  reported.add(key);
  const severity = highestSeverity(matches) ?? top.severity;
  void chrome.runtime.sendMessage({
    type: "content-flag",
    category: top.category,
    severity,
    domain,
    snippet: settings.shareSnippets ? word : undefined,
  });
}

function phraseRegex(phrases: string[]): RegExp | null {
  const parts = phrases
    .map((phrase) => phrase.trim().toLowerCase())
    .filter(Boolean)
    .map((phrase) => {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
      return `\\b${escaped}\\b`;
    });
  if (parts.length === 0) return null;
  return new RegExp(`(${parts.join("|")})`, "giu");
}

const style = document.createElement("style");
style.textContent = `
  .safespace-blur {
    color: transparent;
    background: rgba(28, 43, 54, 0.12);
    border-radius: 4px;
    user-select: none;
  }
`;
document.documentElement.append(style);
