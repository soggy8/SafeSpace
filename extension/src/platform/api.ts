import { apiUrl } from "../env";
import type { Policy } from "../core/types";
import { validatePolicy } from "../core/policy";
import type { PendingEvent } from "./storage";
import type { UsageMap } from "../core/usage";

export type PolicyFetch = {
  policy: Policy | null;
  etag: string | null;
  notModified: boolean;
};

export async function pairDevice(code: string): Promise<string> {
  const response = await fetch(`${apiUrl}/api/v1/pair`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  const body = (await response.json()) as { deviceToken?: string; error?: { message?: string } };
  if (!response.ok || !body.deviceToken) {
    throw new Error(body.error?.message || "That pairing code did not work");
  }
  return body.deviceToken;
}

export async function fetchPolicy(
  token: string,
  etag: string | null,
  meta: { extensionVersion: string; incognitoAllowed: boolean; timeZone: string },
): Promise<PolicyFetch> {
  const params = new URLSearchParams({
    version: meta.extensionVersion,
    incognito: meta.incognitoAllowed ? "1" : "0",
    timeZone: meta.timeZone,
  });
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (etag) headers["If-None-Match"] = etag;
  const response = await fetch(`${apiUrl}/api/v1/policy?${params.toString()}`, { headers });
  if (response.status === 304) {
    return { policy: null, etag, notModified: true };
  }
  const body = (await response.json()) as { policy?: unknown; error?: { message?: string } };
  if (!response.ok) {
    throw new Error(body.error?.message || "Could not load rules");
  }
  return {
    policy: validatePolicy(body.policy),
    etag: response.headers.get("ETag"),
    notModified: false,
  };
}

export async function pushUsage(token: string, timeZone: string, usage: UsageMap): Promise<void> {
  const days = Object.entries(usage).map(([localDate, domains]) => ({ localDate, domains }));
  const response = await fetch(`${apiUrl}/api/v1/usage`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ timeZone, days }),
  });
  if (!response.ok) {
    throw new Error("Could not save screen time");
  }
}

export async function pushEvents(token: string, events: PendingEvent[]): Promise<void> {
  if (events.length === 0) return;
  const response = await fetch(`${apiUrl}/api/v1/events`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      events: events.map((event) => ({
        clientId: event.clientId,
        category: event.category,
        severity: event.severity,
        domain: event.domain,
        occurredAt: event.occurredAt,
        snippet: event.snippet ?? null,
      })),
    }),
  });
  if (!response.ok) {
    throw new Error("Could not save flag events");
  }
}

export async function unpairDevice(token: string): Promise<void> {
  await fetch(`${apiUrl}/api/v1/device`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}
