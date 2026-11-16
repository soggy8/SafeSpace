export type DnrRule = {
  id: number;
  priority: number;
  action: {
    type: "redirect";
    redirect: { regexSubstitution: string };
  };
  condition: {
    regexFilter: string;
    resourceTypes: ["main_frame"];
    requestDomains?: string[];
    excludedRequestDomains?: string[];
    isUrlFilterCaseSensitive: false;
  };
};

// The pattern consumes the whole URL. A shorter match leaves the path glued
// onto the blocked-page query, so the reason never reaches the page.
const HOST_FILTER = "^https?://([^/?#]+).*$";

export function buildBlockRules(input: {
  blockedDomains: string[];
  blockAllReason: "daily-limit" | "quiet-hours" | null;
  allowlist: string[];
  blockedPageUrl: string;
}): DnrRule[] {
  const allow = new Set(input.allowlist);
  const blocked = input.blockedDomains.filter((domain) => domain && !allow.has(domain));
  const rules: DnrRule[] = [];

  if (input.blockAllReason) {
    const rule: DnrRule = {
      id: 1,
      priority: 3,
      action: {
        type: "redirect",
        redirect: {
          regexSubstitution: withQuery(input.blockedPageUrl, {
            site: "\\1",
            reason: input.blockAllReason,
          }),
        },
      },
      condition: {
        regexFilter: HOST_FILTER,
        resourceTypes: ["main_frame"],
        isUrlFilterCaseSensitive: false,
      },
    };
    if (input.allowlist.length > 0) {
      rule.condition.excludedRequestDomains = input.allowlist;
    }
    rules.push(rule);
  }

  if (blocked.length > 0) {
    rules.push({
      id: 2,
      priority: 1,
      action: {
        type: "redirect",
        redirect: {
          regexSubstitution: withQuery(input.blockedPageUrl, { site: "\\1", reason: "blocked-site" }),
        },
      },
      condition: {
        regexFilter: HOST_FILTER,
        resourceTypes: ["main_frame"],
        requestDomains: blocked.slice(0, 1000),
        isUrlFilterCaseSensitive: false,
      },
    });
  }

  return rules;
}

function withQuery(url: string, query: Record<string, string>): string {
  const params = Object.entries(query)
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return `${url}?${params}`;
}
