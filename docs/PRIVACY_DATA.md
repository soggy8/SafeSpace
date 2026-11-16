# Data sent to the server

Update this file in the same change as any new field. The public policy is `site/privacy.html`.

## Parent account

- Email address
- Password hash (argon2id), never the password

## Child

- Name, as typed by the parent

## Device

- SHA-256 of the device token, never the token
- Last seen time
- Extension version
- Whether incognito access is allowed
- Time zone, so screen time is stored on the device's local date

## Policy

- Blocked domains, presets, allowlist
- Daily limit and quiet hours
- Blur on or off
- Share snippets on or off (default off)
- Parent PIN hash and salt (PBKDF2), never the PIN

## Reports

- Screen time: local date, domain, seconds. Kept 90 days.
- Flag event: category, severity, domain, time, client id. Kept 90 days.
- Matched word, only when share snippets is on, at most 200 characters. Kept 90 days.

## Not sent

- Page text, unless share snippets is on
- Full URLs
- Browsing history beyond per-domain seconds
- Self mode rules and screen time
