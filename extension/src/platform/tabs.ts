export async function activeHttpTab(): Promise<{
  url: string;
  domain: string | null;
  audible: boolean;
} | null> {
  const [focused] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const [tab] = focused ? [focused] : await chrome.tabs.query({ active: true });
  if (!tab?.url || !tab.url.startsWith("http")) return null;
  let domain: string | null = null;
  try {
    domain = new URL(tab.url).hostname;
  } catch {
    domain = null;
  }
  return { url: tab.url, domain, audible: Boolean(tab.audible) };
}

export function openOptions(): void {
  chrome.runtime.openOptionsPage();
}

export function openNewTab(): void {
  chrome.tabs.create({});
}
