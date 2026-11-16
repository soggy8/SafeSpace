# 0004 Page text stays on the device by default

## Context

The prototype posted every keyword match, including the matched sentence, to an open `/moderate` endpoint. A news article became a dashboard row, and the text was stored with no account.

## Decision

Keyword matching runs in the content script. A flag event sent to the server contains a category, a severity, a domain, and a time. The matched text is included only when the parent turns on snippet sharing. Self mode never sends page text anywhere.

## Consequences

- Parents see what kind of page was flagged, not a transcript, unless they opt in.
- `docs/PRIVACY_DATA.md` and the privacy policy must list snippet text as optional and off by default.
- The blur overlay does not reveal the original text while a policy is locked.
