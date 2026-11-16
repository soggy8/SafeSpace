import { describe, expect, it } from "vitest";
import { evaluateAccess, secondsToAdd } from "./access";
import { isDomainBlocked, normalizeDomain } from "./domain";
import { hoursToRanges, rangesToHours } from "./hours";
import { findMatches } from "./matcher";
import { defaultPolicy } from "./policy";
import { buildBlockRules } from "./rules";
import type { KeywordCategory, Policy } from "./types";

const categories: KeywordCategory[] = [
  { id: "profanity", severity: "low", phrases: ["cunt"] },
  { id: "self-harm", severity: "high", phrases: ["kill myself"] },
];

function policy(overrides: Partial<Policy> = {}): Policy {
  return { ...defaultPolicy("UTC"), ...overrides };
}

describe("domains", () => {
  it("strips www and matches subdomains only", () => {
    expect(normalizeDomain("https://www.YouTube.com/watch")).toBe("youtube.com");
    expect(normalizeDomain("m.youtube.com")).toBe("m.youtube.com");
    expect(isDomainBlocked("www.youtube.com", ["youtube.com"])).toBe(true);
    expect(isDomainBlocked("m.youtube.com", ["youtube.com"])).toBe(true);
    expect(isDomainBlocked("notyoutube.com", ["youtube.com"])).toBe(false);
    expect(isDomainBlocked("youtube.com.evil.com", ["youtube.com"])).toBe(false);
  });
});

describe("evaluateAccess", () => {
  const fridayNight = new Date("2026-03-13T22:30:00Z");
  const fridayMorning = new Date("2026-03-13T06:30:00Z");
  const saturdayEarly = new Date("2026-03-14T05:00:00Z");
  const saturdayMorning = new Date("2026-03-14T07:00:00Z");

  it("blocks a listed site and allows everything else", () => {
    const rules = policy({ blockedSites: ["example.com"] });
    expect(evaluateAccess(rules, "example.com", fridayMorning, 0).reason).toBe("blocked-site");
    expect(evaluateAccess(rules, "wikipedia.org", fridayMorning, 0).allowed).toBe(true);
  });

  it("enforces the daily limit and names midnight as the end", () => {
    const rules = policy({ dailyLimitMinutes: 120 });
    const open = evaluateAccess(rules, "example.com", fridayMorning, 119 * 60);
    const closed = evaluateAccess(rules, "example.com", fridayMorning, 120 * 60);
    expect(open.allowed).toBe(true);
    expect(closed.reason).toBe("daily-limit");
    expect(closed.endsAt?.toISOString()).toBe("2026-03-14T00:00:00.000Z");
  });

  it("wraps quiet hours across midnight and weekday boundaries", () => {
    const rules = policy({
      quietHours: {
        mon: [],
        tue: [],
        wed: [],
        thu: [],
        fri: [{ start: "22:00", end: "06:00" }],
        sat: [{ start: "22:00", end: "06:00" }],
        sun: [],
      },
    });
    expect(evaluateAccess(rules, "example.com", fridayNight, 0).reason).toBe("quiet-hours");
    expect(evaluateAccess(rules, "example.com", saturdayEarly, 0).reason).toBe("quiet-hours");
    expect(evaluateAccess(rules, "example.com", saturdayMorning, 0).allowed).toBe(true);
  });

  it("handles a DST spring-forward night in New York", () => {
    const rules = policy({
      timeZone: "America/New_York",
      quietHours: {
        mon: [],
        tue: [],
        wed: [],
        thu: [],
        fri: [],
        sat: [],
        sun: [{ start: "01:00", end: "03:00" }],
      },
    });
    const before = new Date("2026-03-08T06:30:00Z");
    const after = new Date("2026-03-08T07:30:00Z");
    expect(evaluateAccess(rules, "example.com", before, 0).reason).toBe("quiet-hours");
    expect(evaluateAccess(rules, "example.com", after, 0).allowed).toBe(true);
  });

  it("lets the allowlist win and keeps focus separate from policy sites", () => {
    const rules = policy({
      blockedSites: ["youtube.com"],
      allowlist: ["school.edu"],
    });
    expect(evaluateAccess(rules, "school.edu", fridayMorning, 0).allowed).toBe(true);
    expect(
      evaluateAccess(rules, "reddit.com", fridayMorning, 0, { focusSites: ["reddit.com"] }).reason,
    ).toBe("focus");
  });
});

describe("timer", () => {
  it("adds one minute when a tab is audible and active, not two", () => {
    expect(secondsToAdd({ hasActiveHttpTab: true, userActive: true, audible: true })).toBe(60);
    expect(secondsToAdd({ hasActiveHttpTab: true, userActive: false, audible: false })).toBe(0);
    expect(secondsToAdd({ hasActiveHttpTab: false, userActive: true, audible: true })).toBe(0);
  });
});

describe("matcher", () => {
  it("does not flag Scunthorpe and does flag a whole word", () => {
    expect(findMatches("Welcome to Scunthorpe", categories)).toEqual([]);
    expect(findMatches("that word is cunt", categories)[0]?.category).toBe("profanity");
  });

  it("matches a phrase across spaces", () => {
    expect(findMatches("I want to kill myself tonight", categories)[0]?.severity).toBe("high");
  });
});

describe("block rules", () => {
  it("matches the whole URL so the blocked-page query stays intact", () => {
    const [rule] = buildBlockRules({
      blockedDomains: [],
      blockAllReason: "daily-limit",
      allowlist: [],
      blockedPageUrl: "chrome-extension://id/blocked.html",
    });
    const match = "https://example.com/watch".match(new RegExp(rule?.condition.regexFilter ?? ""));
    expect(match?.[0]).toBe("https://example.com/watch");
    expect(match?.[1]).toBe("example.com");
  });
});

describe("hours", () => {
  it("merges a bedtime that crosses midnight", () => {
    const ranges = hoursToRanges([21, 22, 23, 0, 1, 2, 3, 4, 5, 6]);
    expect(ranges).toEqual([{ start: "21:00", end: "07:00" }]);
    expect(rangesToHours(ranges)).toEqual([0, 1, 2, 3, 4, 5, 6, 21, 22, 23]);
  });
});
