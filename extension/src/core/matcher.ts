import type { KeywordCategory, KeywordMatch } from "./types";

export function findMatches(text: string, categories: KeywordCategory[]): KeywordMatch[] {
  const matches: KeywordMatch[] = [];
  const seen = new Set<string>();
  for (const category of categories) {
    for (const phrase of category.phrases) {
      const pattern = phrasePattern(phrase);
      if (!pattern) continue;
      pattern.lastIndex = 0;
      if (!pattern.test(text)) continue;
      const key = `${category.id}:${phrase.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({
        category: category.id,
        severity: category.severity,
        phrase,
      });
    }
  }
  return matches;
}

export function highestSeverity(matches: KeywordMatch[]): "low" | "medium" | "high" | null {
  if (matches.some((match) => match.severity === "high")) return "high";
  if (matches.some((match) => match.severity === "medium")) return "medium";
  if (matches.length > 0) return "low";
  return null;
}

function phrasePattern(phrase: string): RegExp | null {
  const trimmed = phrase.trim().toLowerCase();
  if (!trimmed) return null;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const startsWord = /^[\p{L}\p{N}_]/u.test(trimmed);
  const endsWord = /[\p{L}\p{N}_]$/u.test(trimmed);
  const prefix = startsWord ? "\\b" : "";
  const suffix = endsWord ? "\\b" : "";
  return new RegExp(`${prefix}${escaped}${suffix}`, "iu");
}
