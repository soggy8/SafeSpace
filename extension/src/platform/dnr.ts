import type { DnrRule } from "../core/rules";

export async function applyDynamicRules(rules: DnrRule[]): Promise<void> {
  const limit = chrome.declarativeNetRequest.MAX_NUMBER_OF_DYNAMIC_AND_SESSION_RULES;
  if (rules.length > limit) {
    throw new Error(`Need ${rules.length} dynamic rules and Chrome allows ${limit}`);
  }
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [1, 2],
    addRules: rules as chrome.declarativeNetRequest.Rule[],
  });
}
