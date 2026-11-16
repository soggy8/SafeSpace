# Contributing

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/ENGINEERING.md`, and `docs/GLOSSARY.md` before changing code.

- Extension checks: `npm run typecheck && npm run lint && npm test && npm run build` in `extension/`
- Server checks: `ruff check && ruff format --check && pyright && pytest` in `server/`
- Shared files: `bash scripts/sync-shared.sh` and commit the copies

Use the glossary words. Do not add a dependency, a permission, a policy field, or a token without saying why in the change.

Bugs need a failing test at the seam where the bug happens. UI changes need a screenshot and the slop checklist in `docs/DESIGN.md`.
