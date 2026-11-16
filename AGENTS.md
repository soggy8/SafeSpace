# SafeSpace

SafeSpace is a free, open-source Chrome extension and parent dashboard. Parents set when and where a child can browse. Anyone can also use it alone, with no account. The extension enforces rules in the browser. The server stores policy and reports. If the server is down, the last cached policy still applies.

## How to work in this repo

1. Read this file, then [docs/DESIGN.md](docs/DESIGN.md), [docs/ENGINEERING.md](docs/ENGINEERING.md), [docs/GLOSSARY.md](docs/GLOSSARY.md), and the ADRs in [docs/adr/](docs/adr/).
2. Pick one task. Restate its done checks before you start.
3. Follow the rules even when they feel slow. Prefer the smallest change that fully solves the task.
4. Finish by running the done checks and pasting the command output. A check that was not run counts as failed.
5. If a decision is not covered, stop and ask. Record the answer as an ADR.

## Layout

- `extension/` Chrome MV3 extension. `src/core` is pure logic. `src/platform` is the only code that calls `chrome.*` or `fetch`.
- `server/` Flask API and server-rendered parent dashboard.
- `shared/` `policy.schema.json`, `keywords.json`, `tokens.css`. Copied into packages by `scripts/sync-shared.sh`.
- `site/` static landing, donate, privacy, and terms pages.
- `deploy/` Docker Compose, Caddy, backups.

## Agent rules

- Do one task at a time.
- Do not guess Chrome APIs. Check developer.chrome.com. Known constraints: the service worker dies when idle, `chrome.alarms` minimum period is 30 seconds (use 1 minute), content scripts cannot be ES modules (esbuild bundles them), and extension pages cannot load remote scripts or fonts. Read DNR rule limits from `chrome.declarativeNetRequest` constants.
- Say so explicitly if you add a dependency, widen a permission, change `policy.schema.json`, send a new field to the server, or change a token in `tokens.css`.
- Every new field sent to the server is added to [docs/PRIVACY_DATA.md](docs/PRIVACY_DATA.md) and the privacy policy in the same change.
- If a check fails, stop and report the output. Never skip tests, delete failing assertions, or add ignores to get green.
- For UI work, take a screenshot and run the slop checklist in [docs/DESIGN.md](docs/DESIGN.md).
- Use the words in [docs/GLOSSARY.md](docs/GLOSSARY.md) in code, UI, and docs.

## Docs

- [Design system](docs/DESIGN.md)
- [Engineering rules](docs/ENGINEERING.md)
- [Glossary](docs/GLOSSARY.md)
- [Privacy data inventory](docs/PRIVACY_DATA.md)
- [Self-hosting](docs/SELF_HOSTING.md)
- [ADRs](docs/adr/)
