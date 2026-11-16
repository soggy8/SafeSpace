# 0001 Enforcement lives in the browser

## Context

The prototype stored focus state on the server and redirected tabs from the service worker. A child could go back, disable the extension, or keep browsing while the server was down. Parents also need rules to keep working on a flaky connection.

## Decision

The extension enforces blocked sites, the daily limit, and quiet hours with `chrome.declarativeNetRequest`. The server stores the policy and receives reports. The extension caches the last valid policy and keeps enforcing it when the server is unreachable.

## Consequences

- Blocking survives a server outage and a service-worker restart.
- A Chrome extension still cannot stop the child from removing it. The server alerts the parent when a device stops checking in. The docs say this plainly.
- Policy must be a pure data document the extension can evaluate without the server.
