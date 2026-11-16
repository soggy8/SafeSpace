# Self-hosting

SafeSpace runs as Docker Compose: Postgres, the Flask app, the static site, and Caddy.

## Requirements

- A host with Docker
- A domain and two names: `safespace.example.com` and `app.safespace.example.com`
- Ports 80 and 443 open

## Configure

Copy `.env.example` to `.env`.

- `SECRET_KEY` a long random string
- `PUBLIC_URL` `https://app.safespace.example.com`
- `EXTENSION_ORIGIN` `chrome-extension://` plus the id from `chrome://extensions`
- `COOKIE_SECURE=true`
- `SITE_DOMAIN` and `APP_DOMAIN` for Caddy
- `SMTP_HOST` and the rest if you want email. Without SMTP, messages are written to the API log, including confirmation links.

## Start

```bash
docker compose -f deploy/docker-compose.yml up -d --build
```

The API container runs `alembic upgrade head` before gunicorn. Open `https://app.safespace.example.com/healthz` and expect `{"status":"ok"}`.

Point the extension build at the API:

```bash
API_URL=https://app.safespace.example.com SUPPORT_URL=https://safespace.example.com/donate.html npm run build --prefix extension
```

Load `extension/dist` in Chrome, or upload the zip from CI.

## Backups

`deploy/backup.sh` writes a `pg_dump` under `/var/backups/safespace`. `deploy/safespace-backup.timer` runs it nightly. Restore once onto a scratch database:

```bash
docker compose -f deploy/docker-compose.yml exec -T db psql -U safespace -d postgres -c 'CREATE DATABASE safespace_restore'
gunzip -c /var/backups/safespace/safespace-YYYYMMDD.sql.gz | docker compose -f deploy/docker-compose.yml exec -T db psql -U safespace -d safespace_restore
```

## Jobs

`deploy/safespace-jobs.timer` calls the offline-device alert and the 90-day retention purge with header `X-Job-Key: $SECRET_KEY`.

## Managed Chrome

An extension cannot block its own removal. On a managed browser, force-install SafeSpace with the ExtensionSettings policy and set the incognito mode to spanning if you want incognito covered. The dashboard shows "Incognito not covered" when the paired browser has not been allowed in incognito.
