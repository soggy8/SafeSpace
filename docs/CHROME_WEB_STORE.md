# Chrome Web Store listing

The developer account is a one-time $5 fee. Google's agreement requires the account holder to be an adult, so a parent should own the account if the maintainer is under 18.

Publish the first build as unlisted. Move it to public after the family beta.

## Listing copy

**Name:** SafeSpace

**Summary:** Blocks sites, ends the day on time, and blurs harmful words. For a parent, or for yourself.

**Single purpose:** SafeSpace applies browsing rules the person set for themselves, or rules a parent saved for a paired browser.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Saves the policy, screen time, and device token on the device |
| `tabs` | Reads the active tab's domain and whether it is audible, so a minute is counted once |
| `alarms` | Wakes the service worker every minute. A timer in the worker would stop when Chrome suspends it |
| `declarativeNetRequest` | Redirects blocked navigations before the page loads |
| `notifications` | Warns at 15 and 5 minutes left in the daily limit |
| `<all_urls>` | Blur has to see text on the pages the person visits. Rules are enforced for those same sites. The extension does not send page text unless a parent turns on matched words |

## Assets

- Icons at 16, 32, 48, and 128 in `extension/public/icons`
- Screenshots of the popup, the blocked page, and the parent week grid
- Privacy policy URL: the hosted `privacy.html`

## Privacy form

- Data is not sold
- Account email is collected on the website, not by the extension alone
- The extension sends domains, durations, categories, extension version, incognito flag, and time zone when paired
- Page content is not collected unless the parent enables matched words
