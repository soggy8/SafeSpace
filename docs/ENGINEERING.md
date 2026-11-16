# Engineering rules

## Architecture

- The extension enforces. The server stores and reports. The dashboard edits policy. No rule may depend on the server being reachable.
- `shared/policy.schema.json` is the Policy contract, including a `version` field. The server pydantic model mirrors it. A test asserts the generated JSON schema matches the committed file. The extension validates incoming policy before applying it and keeps the last valid one on failure.
- `extension/src/core/` is pure. Functions take inputs, including `now: Date`, and return values. They never call `chrome.*`, `fetch`, or `Date.now()`.
- `extension/src/platform/` is the only code that touches Chrome APIs or `fetch`. Each module wraps one API and returns promises.
- The service worker is stateless. MV3 kills it after about 30 seconds idle. State lives in `chrome.storage.local` or `chrome.storage.session`. Register every listener synchronously at the top of `main.ts`. Read state at the start of each event.
- Storage is versioned with a `schemaVersion` key. Migrations run in `chrome.runtime.onInstalled`. Never rename a key without a migration.
- Every `chrome.runtime.sendMessage` type and payload is a typed union in `src/messages.ts`.
- Server routes parse input with pydantic, call one service function, and return JSON or a template. Services never import `flask.request`. Models are SQLAlchemy 2.0 typed mappings. Config comes from a pydantic-settings `Settings` class.
- Hard-to-reverse decisions go in `docs/adr/NNNN-title.md` with context, decision, and consequences.

## Code standards

- Extension: TypeScript `strict`, esbuild into `extension/dist/`, `tsc --noEmit`, ESLint, Prettier. No `any`. No `@ts-ignore` without a comment naming the reason. `API_URL` is set at build time with esbuild `define`.
- Server: Python 3.12, `ruff format`, `ruff check`, pyright basic mode, type hints on every function.
- Name things with the words in `docs/GLOSSARY.md`. Small functions, no abbreviations, early returns.
- Never swallow errors. In the extension, catch at the event-handler boundary, log once as `[SafeSpace] <what failed>`, and keep enforcing the cached policy. On the server, services raise typed domain errors. One handler maps them to `{"error": {"code", "message"}}`. Never return stack traces.
- The server stores UTC. Usage is keyed by the device's local date. The device sends `localDate` and `timeZone`.
- Never use `innerHTML` with data. Use `textContent` or Jinja autoescaping. No `eval`. No remote code.
- Before adding a dependency, say why the platform or stdlib cannot do the job. Pin exact versions.
- Comments only for constraints the code cannot show.
- Every new field sent to the server is added to `docs/PRIVACY_DATA.md` and the privacy policy in the same change. Page text never leaves the device unless the parent enabled snippet sharing.

## Testing

- `core/` unit tests in vitest: domain matching, schedule edges (midnight, DST, weekday wrap), the daily limit, and the keyword matcher (including "Scunthorpe" not matching).
- Server tests use pytest against Postgres, with factories for parent, child, and device. Every API route has a happy-path test and an auth-failure test.
- Playwright loads `extension/dist` with `--load-extension`. Three smoke flows: a blocked site redirects, the daily limit locks, pairing works against a local server.
- Every bug fix ships with a regression test at the seam where the bug happens. A test that passes before the fix does not count.

## Debugging

1. Reproduce first. A failing test, curl, or Playwright script that shows the exact symptom. Without a repro, do not fix.
2. List 2 to 4 causes, each with a prediction, and test one variable at a time.
3. Temporary logs use a unique tag such as `[DEBUG-7f3a]`. `rg "DEBUG-"` must return nothing before you finish.
4. Fix, watch the repro go green, and write the cause in the summary.

Extension: service worker console at `chrome://extensions`.

- `await chrome.storage.local.get(null)`
- `await chrome.declarativeNetRequest.getDynamicRules()`
- Stop the worker to test restart behavior.

Server: every log line carries a request id. `docker compose logs -f api`. Reproduce device calls with `curl -H "Authorization: Bearer $DEVICE_TOKEN"`. Never paste real tokens into chat or commits.

## Security

- Device tokens are 32 random bytes, shown once, stored as SHA-256. Pairing is rate-limited. Passwords use argon2id.
- Session cookies are `Secure`, `HttpOnly`, `SameSite=Lax`. CSRF on every dashboard form. Only the ORM touches SQL.
- CORS on `/api/v1` allows the extension origin only. Secrets live in env vars. `.env` is gitignored. `.env.example` is committed.
- CI runs `pip-audit` and `npm audit --omit=dev`. Adding an extension permission needs an ADR and an updated store justification.

## Git and releases

- Conventional commits. `main` stays deployable.
- CI must pass typecheck, lint, tests, build, and audit before merge.
- Semver lives in `extension/public/manifest.json` and `server/safespace/__init__.py`. Keep `CHANGELOG.md`.
- Tag `vX.Y.Z`. CI builds the extension zip and the server image. Upload the zip to the Web Store by hand. Deploy the server with `docker compose pull && docker compose up -d`.
