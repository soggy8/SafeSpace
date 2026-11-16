# 0002 Server-rendered parent dashboard

## Context

The prototype dashboard was a static page that polled an unauthenticated API. A separate SPA would need its own auth client, a JWT layer, and a second build.

## Decision

The parent dashboard is server-rendered with Jinja and htmx, in the same Flask app as the API. Parents authenticate with cookie sessions. The device API is a separate JSON surface that uses a device token.

## Consequences

- One deployable process. CSRF and session cookies cover the dashboard.
- Interactive pieces (the week grid, pairing countdown) are small htmx or vanilla fragments, not a client framework.
- The device API must not rely on the parent session cookie.
