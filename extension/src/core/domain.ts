export function normalizeDomain(raw: string): string | null {
  let site = raw.trim().toLowerCase();
  if (!site) return null;
  if (site.includes("/") && !site.includes("://")) {
    site = site.split("/")[0] ?? site;
  }
  try {
    const withScheme = site.includes("://") ? site : `https://${site}`;
    const host = new URL(withScheme).hostname.replace(/\.$/, "").replace(/^www\./, "");
    if (!host || host.includes(" ")) return null;
    return host;
  } catch {
    return null;
  }
}

export function isDomainBlocked(domain: string, blockedSites: string[]): boolean {
  const clean = domain.trim().toLowerCase().replace(/^www\./, "");
  if (!clean || blockedSites.length === 0) return false;
  return blockedSites.some((site) => {
    if (!site) return false;
    return clean === site || clean.endsWith(`.${site}`);
  });
}

export function uniqueDomains(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const domain = normalizeDomain(value);
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    result.push(domain);
  }
  return result;
}
