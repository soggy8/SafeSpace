# SafeSpace design system

## Direction

- **Product:** a browser extension and dashboard that lets parents decide when and where their child can browse, and lets anyone set limits for themselves.
- **Character:** steady, plain-spoken, kind to the kid.
- **World:** the family week planner on the fridge. A printed week grid with allowed time marked in highlighter and rules written in ink.
- **Moment:** the week grid, 7 days by 24 hours. Allowed time is highlighter yellow, blocked time is hatched ink, and a thin ink line marks now. It is the one rich element per screen. It appears as the hero on the landing page, as the editor at the top of the dashboard child page, and as a single today row in the popup.
- **Signature:** the highlighter stroke. A flat yellow bar with slightly squared ends behind text. It only ever means time that is allowed or time left. Never decoration, buttons, or links.

The current prototype UI (SaaS blue, emoji labels, glowing status dot, gradients, Poppins) is not the design. Do not extend it.

## Color

Tokens live in `shared/tokens.css`. Component CSS uses variables only. No raw hex in component CSS.

Light:

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#F5F6F3` | Page background |
| `--surface` | `#FFFFFF` | Cards and panels |
| `--surface-2` | `#EEF0EC` | Selected navigation and quiet secondary areas |
| `--ink` | `#1C2B36` | Primary text, primary button, the now line |
| `--ink-2` | `#4A5A66` | Secondary text |
| `--ink-3` | `#65727D` | Muted text. `#687580` measured 4.36:1 on `--paper`, so this is one step darker at 4.55:1 |
| `--line` | `rgba(28, 43, 54, 0.10)` | Hairline borders |
| `--line-strong` | `rgba(28, 43, 54, 0.22)` | Emphasized dividers and panel edges |
| `--highlight` | `#F5C842` | Allowed or remaining time. Fill only, with `--ink` text on top |
| `--highlight-soft` | `#FBEAB0` | Allowed cells in the week grid |
| `--ok` | `#2E7D5B` | Saved, within limit |
| `--warn` | `#9A5B00` | Nearing limit |
| `--danger` | `#B3261E` | High-severity alert, error |

Dark follows `prefers-color-scheme`. There is no manual theme toggle in the popup.

| Token | Value |
| --- | --- |
| `--paper` | `#12181D` |
| `--surface` | `#192127` |
| `--surface-2` | `#202A31` |
| `--ink` | `#E7EBED` |
| `--ink-2` | `#B3BDC3` |
| `--ink-3` | `#8A959C` |
| `--line` | `rgba(231, 235, 237, 0.10)` |
| `--line-strong` | `rgba(231, 235, 237, 0.22)` |
| `--highlight` | `#E9C04A` |
| `--highlight-soft` | `rgba(233, 192, 74, 0.18)` |
| `--ok` | `#5FB38A` |
| `--warn` | `#E0A44A` |
| `--danger` | `#F07A6F` |

Rules:

- Surfaces stay neutral. Color lives in the week grid, the highlighter stroke, and semantic states.
- The primary button is `--ink` with `--paper` text. Secondary buttons have a `--line` border and `--ink` text. There is no blue.
- Blocked time uses a hatch: diagonal ink lines at 12% opacity (`repeating-linear-gradient`). This is the only allowed gradient, because it means blocked.

## Type

- Atkinson Hyperlegible Next (400, 500, 600) for interface text. Atkinson Hyperlegible Mono for clock times, durations, domains, and pairing codes.
- Self-host the woff2 files. No Google Fonts CDN. MV3 blocks remote fonts on extension pages.
- Scale in px: 12, 14, 16, 20, 26, 36, plus 56 and 68 for landing-page display copy. Body is 14 in the popup and 16 elsewhere. Nothing below 12.
- Line height 1.45 for body, 1.15 for headings. Hierarchy comes from size and color, not weight. 600 at most.
- Sentence case. No uppercase tracked labels. No italics for emphasis. Tabular numbers for figures.

## Space, shape, depth, motion

- 4px grid: 4, 8, 12, 16, 24, 32, 48, 64, 96. Space inside a group is smaller than space between groups.
- Radius: controls 8, cards 12, panels and modals 16. Inner radius equals outer radius minus padding. Full pills only for toggle tracks and status dots.
- Hairline borders and surface steps. No shadows on cards. Menus may use `0 4px 12px rgba(28, 43, 54, 0.08)` in light mode only.
- Motion: 120ms for feedback, 200ms for things that enter, easing `cubic-bezier(0.2, 0, 0, 1)`. Transition `background-color`, `border-color`, `opacity`, `transform` only. Never `all`. No hover lift, no pulsing, no looping animation. `prefers-reduced-motion: reduce` turns motion off.
- Focus ring: `2px solid var(--ink)` with a 2px offset on every interactive element.

## Icons and logo

- Lucide, 16px, 1.5 stroke, `currentColor`, inline SVG. Fixed 16px box, 8px gap to the label. Icons take the color of the text next to them.
- Logo: the word "SafeSpace" in Atkinson 600, plus a 2 by 2 grid of rounded week cells with one cell filled in highlighter. Export 16, 32, 48, and 128. No shield, padlock, or gradient tile.

## Copy

- Parent-facing copy is factual and calm. Never use fear.
- Child-facing copy explains the rule and when it ends. It never shames.
- Buttons say exactly what happens. The result repeats the word: "Save rules" produces "Rules saved".
- Errors say what happened and what to do next. They do not apologize.
- No exclamation marks, emoji, trailing periods on labels and buttons, middle-dot meta strings, or arrows on buttons.
- Banned words: seamless, supercharge, unlock, empower, AI-powered, peace of mind, journey, revolutionize.

Fixed strings:

- Limit reached: "Today's 2 hours are used. Browsing opens again tomorrow at 00:00"
- Focus button: "Start focus" / "Stop focus"
- Settings: "Open settings"
- Blur toggle: "Blur harmful words"
- Blocked page: "{domain} is off until {time}", then "Set by your parent" or "Set by you", then "Open a new tab"
- Offline: "Can't reach SafeSpace right now. Your rules still apply. Trying again in 5 minutes"

## Screen recipes

- **Popup (360 wide, at most 600 tall):** wordmark and mode ("Self mode" or "Managed by {name}'s parent"), the today row of the week grid, time left as a large mono figure on a highlighter stroke, active rules as a plain list, one primary action. No theme toggle. No flagged-message list.
- **Blocked page:** short centered column. Domain in mono, the reason, when the rule ends, one button.
- **Options and onboarding:** one column, max 640. Sections separated by space, not cards. Onboarding asks one question per screen.
- **Dashboard:** 240 sidebar, content up to 1200. Week grid editor is the biggest element on the child page. Below it, a 7-day screen time chart (only today uses the accent) and a flag event list. At most 3 stat figures.
- **Landing:** split hero. Headline and two actions ("Add to Chrome", "See how pairing works") on the left, the week grid on the right. Long text aligns left. No stock photos, no fake testimonials, no invented user counts.

## Slop checklist

Run this before every UI change and attach a screenshot.

- [ ] No emoji in the interface
- [ ] No gradients except the blocked-time hatch, and no glows or colored shadows
- [ ] No uppercase tracked labels, nothing below 12px, no Poppins or Inter
- [ ] No pill buttons, no `transition: all`, no hover lift
- [ ] Only tokens from `shared/tokens.css`. No raw hex in component CSS
- [ ] Highlighter means allowed or remaining time and nothing else
- [ ] One rich element per screen, the week grid or the time-left figure
- [ ] Copy follows the voice rules, and every error says what to do next
- [ ] Keyboard focus is visible, contrast meets AA, and reduced motion is respected
- [ ] Template check: if you swapped the name for another product, would this screen still fit? If yes, push the week grid and copy harder
