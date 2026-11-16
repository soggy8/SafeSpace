# SafeSpace

SafeSpace blocks sites, ends the day on time, and blurs harmful words. A parent can pair a child's browser with a dashboard. Anyone can also use it alone, with no account.

The extension enforces the rules. The server stores them. If the server is down, the last saved rules still apply.

## Develop

```bash
docker compose -f deploy/docker-compose.yml up -d db
cd server && python -m venv .venv && .venv/bin/pip install -e ".[dev]" && .venv/bin/pytest
cd ../extension && npm install && npm test && npm run build
```

Load `extension/dist` at `chrome://extensions`. The dashboard runs with:

```bash
cd server && DATABASE_URL=postgresql+psycopg://safespace:safespace@localhost:5433/safespace .venv/bin/flask --app safespace.wsgi:app run --debug
```

Open `http://127.0.0.1:5000/app/signup`. Confirmation links are printed in the server log until SMTP is set.

## Layout

- `extension/` Chrome extension. Pure rules live in `src/core`.
- `server/` Flask API and parent dashboard.
- `site/` Landing page, donate page, privacy, and terms.
- `shared/` Policy schema, keyword list, and design tokens.
- `docs/` Design system, engineering rules, and operations.

License: GNU Affero General Public License v3. See `LICENSE`.
