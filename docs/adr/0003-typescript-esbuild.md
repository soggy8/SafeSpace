# 0003 TypeScript and esbuild for the extension

## Context

The prototype was three loose JavaScript files with a hardcoded backend URL in each. Content scripts and the service worker need to share policy logic, and content scripts cannot be ES modules.

## Decision

The extension is TypeScript in strict mode, bundled with esbuild into `extension/dist/`. Shared logic lives in `src/core` and is imported by the background and content bundles. `API_URL` is injected at build time.

## Consequences

- `chrome://extensions` loads `extension/dist`, not `extension/src`.
- A type error fails CI before a broken policy reaches a device.
- esbuild is a dev dependency because the platform cannot bundle MV3 scripts on its own.
