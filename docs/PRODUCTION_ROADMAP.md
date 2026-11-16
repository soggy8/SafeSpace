# SafeSpace production roadmap

This note described the hackathon prototype. The current build is the repository root, [AGENTS.md](../AGENTS.md), and the docs in this folder.

> A comprehensive todo list for making SafeSpace production-ready, including research on payment processing for North Macedonia (under 18).

---

## ⚠️ CRITICAL: Payment Processing Research

### Your Situation
- **Location:** North Macedonia
- **Age:** Under 18
- **Challenge:** Most payment processors require 18+ and have limited support in the Balkans

### 🚫 What WON'T Work (or will be difficult)

| Provider | Issue |
|----------|-------|
| **Stripe** | Not officially supported in North Macedonia |
| **PayPal** | Limited functionality in the region, users report account issues |
| **2Checkout/Verifone** | Reported difficulties in North Macedonia |
| **Skrill** | Requires registered company documentation |

### ✅ Recommended Options

#### Option 1: **Merchant of Record Services** (BEST for your situation)
These services act as the legal seller of your product, handling all tax/legal compliance. You're essentially a contractor who receives payouts.

| Service | Why It Could Work | Considerations |
|---------|-------------------|----------------|
| **[Paddle](https://paddle.com)** | Acts as merchant of record, handles global taxes, pays you as a contractor. Works with sellers worldwide. | May still require 18+ or parent involvement. Contact them directly. |
| **[Lemon Squeezy](https://lemonsqueezy.com)** | Newer alternative to Paddle, handles compliance, pays out to any bank worldwide. | Lower fees than Paddle, worth investigating. |
| **[Gumroad](https://gumroad.com)** | Simple setup, handles payments globally, creator-friendly. | Higher fees (10%+), but easiest to start. |
| **[FastSpring](https://fastspring.com)** | Enterprise-grade MoR, supports global payouts. | Better for larger scale, may have minimums. |

**Why Merchant of Record is ideal:**
- They are the "seller" legally, not you
- They handle VAT, sales tax, compliance
- They pay YOU (like receiving freelance income)
- May be more flexible with age since you're not the merchant

#### Option 2: **Local Payment Solutions (North Macedonia)**

| Service | Description |
|---------|-------------|
| **[TransFi](https://transfi.com)** | Supports North Macedonia, integrates digital wallets, SEPA, online banking |
| **HalkPay** (Halkbank) | Local QR-based payment system, popular in MK |
| **NLB Pay** | Mobile payment integration from NLB bank |

#### Option 3: **Parental Involvement** (Most Reliable)
- Have a parent/guardian register the merchant account
- They legally own the payment relationship
- You handle the technical integration
- Profits flow through their account

### 📋 Recommended Action Plan for Payments

1. **First:** Contact Paddle and Lemon Squeezy directly
   - Explain your situation
   - Ask about age requirements for receiving payouts
   - Ask if a parent can be the account holder while you develop

2. **Backup:** Set up with parent as account holder
   - Parent registers for Stripe Atlas (creates US LLC) OR
   - Parent opens Paddle/Lemon Squeezy account in their name
   - You receive funds as allowance/contractor

3. **MVP Option:** Start with Gumroad
   - Easiest to set up
   - Can migrate later when you're 18
   - Higher fees but lower friction

4. **Long-term:** When you turn 18
   - Register proper business entity
   - Move to Stripe (if they add MK support) or Paddle
   - Proper tax registration in North Macedonia

---

## 🏗️ 1. Infrastructure & Database

Currently all data is stored **in-memory** (lost on restart).

- [ ] Add PostgreSQL or MongoDB database
- [ ] Design database schema for users, subscriptions, devices, schedules
- [ ] Set up database migrations (Alembic for SQLAlchemy)
- [ ] Configure production WSGI server (Gunicorn + Eventlet/Gevent)
- [ ] Add Redis for caching and session management
- [ ] Set up environment variable configuration (`.env` files, python-dotenv)
- [ ] Create Docker and Docker Compose configuration
- [ ] Set up CI/CD pipeline (GitHub Actions)
- [ ] Add health check endpoints for monitoring

---

## 🔐 2. Authentication & User Management

Currently **no authentication** — dashboard is open to anyone.

- [ ] Implement parent account registration and login
- [ ] Add JWT or session-based authentication
- [ ] Create child/device profiles linked to parent accounts
- [ ] Implement parent PIN/password protection for dashboard access
- [ ] Add email verification for new accounts
- [ ] Implement password reset functionality
- [ ] Add OAuth options (Google, Apple) for easier sign-up
- [ ] Create device linking system (extension ↔ account pairing via code)
- [ ] Add "forgot password" flow
- [ ] Implement account deletion (GDPR requirement)

---

## 💰 3. Subscription & Payment System

### Tier Comparison

| Feature | Free Tier | Premium Tier |
|---------|-----------|--------------|
| Kids/Devices | 1 | Unlimited |
| Daily Screen Time | Fixed 2 hours | Fully configurable |
| Word Moderation | Keyword dictionary only | Full AI moderation |
| Domain Lists | Fixed preset lists | Custom lists |
| Scheduling | ❌ Not available | ✅ Full access |
| Focus Mode Presets | Basic (social media) | All categories |
| Reports | Basic stats | Detailed analytics + export |

### Implementation Tasks

- [ ] Research and select payment provider (see above)
- [ ] Create subscription tiers model in database
- [ ] Build pricing/upgrade page with feature comparison
- [ ] Integrate chosen payment gateway API
- [ ] Implement subscription webhook handlers (new, upgrade, cancel, failed payment)
- [ ] Add feature gating middleware to enforce tier limitations
- [ ] Build billing management page (view invoices, update card, cancel)
- [ ] Add free trial period support (14-day premium trial)
- [ ] Implement grace period for failed payments
- [ ] Create upgrade prompts in free tier when hitting limits

---

## 🤖 4. AI Moderation System

Currently using only keyword matching in `utils/moderation.py`.

### Free Tier (Keyword-based)
- [ ] Expand the existing keyword dictionary
- [ ] Add more categories (cyberbullying phrases, grooming patterns)
- [ ] Improve matching algorithm (handle leetspeak, spacing tricks)

### Premium Tier (AI-powered)
- [ ] Integrate OpenAI Moderation API
- [ ] Add fallback to keyword-based if API fails
- [ ] Implement confidence scores and severity levels
- [ ] Add context-aware moderation (considers surrounding text)
- [ ] Build image/media moderation support
- [ ] Create moderation queue for parent review
- [ ] Add parent override capability (mark as safe/unsafe)
- [ ] Implement rate limiting for AI API calls (cost control)
- [ ] Cache AI moderation results to reduce API calls
- [ ] Add moderation history/audit log

---

## ⏰ 5. Scheduling System (Premium Only)

*"Blocking certain domains through the week but unlocking them on the weekend"*

- [ ] Design schedule data model:
  ```
  Schedule {
    id, child_id, name,
    time_start, time_end,
    days_of_week: [mon, tue, wed, thu, fri],
    action: "block" | "allow",
    targets: [domains] | [categories],
    timezone
  }
  ```
- [ ] Build API endpoints (CRUD for schedules)
- [ ] Create schedule evaluation engine (what rules are active now?)
- [ ] Add timezone support and automatic DST handling
- [ ] Implement per-domain scheduling (e.g., YouTube only on weekends)
- [ ] Add screen time limit scheduling (different limits per day)
- [ ] Build schedule UI in dashboard:
  - [ ] Calendar/week view
  - [ ] Drag-and-drop time blocks
  - [ ] Quick presets
- [ ] Create schedule templates:
  - [ ] "Homework Mode" (block social media weekday afternoons)
  - [ ] "Bedtime" (block everything after 9 PM)
  - [ ] "Weekend Freedom" (fewer restrictions Sat/Sun)
- [ ] Sync schedules to extension in real-time

---

## 🎯 6. Focus Mode Enhancements

### Fixed Lists (Free Tier)
- [ ] Create preset blocked site lists:
  - [ ] Social Media (facebook, instagram, tiktok, twitter, snapchat)
  - [ ] Gaming (steam, roblox, twitch, discord gaming)
  - [ ] Streaming (youtube, netflix, twitch, disney+)
  - [ ] News/Media (reddit, 9gag, buzzfeed)
- [ ] Only allow selection of presets, no custom entries

### Custom Lists (Premium)
- [ ] Build custom domain list management UI
- [ ] Add category-based blocking (select "Gaming" vs individual sites)
- [ ] Implement domain allowlisting (always allow educational sites)
- [ ] Add domain suggestions/autocomplete

### General Improvements
- [ ] Add focus session history and statistics
- [ ] Create focus streak/gamification (badges, streaks)
- [ ] Add break reminders during long focus sessions
- [ ] Implement "emergency bypass" with parent notification
- [ ] Add focus session goals (e.g., "2 hours of homework")

---

## 📊 7. Dashboard Improvements

Current dashboard is basic and needs a major overhaul.

### UI/UX Redesign
- [ ] Redesign with modern UI framework (Tailwind CSS + shadcn/ui or similar)
- [ ] Create consistent design system (colors, typography, spacing)
- [ ] Add dark mode support
- [ ] Make fully responsive for mobile parent access
- [ ] Add loading states and skeleton screens

### New Features
- [ ] Add interactive charts (Chart.js or Recharts):
  - [ ] Daily/weekly/monthly screen time trends
  - [ ] Most visited sites breakdown (pie chart)
  - [ ] Moderation activity over time
- [ ] Build per-child/device view with profile switching
- [ ] Add real-time activity feed (what is child doing now?)
- [ ] Create exportable reports (PDF/CSV) for activity summaries
- [ ] Add notification center for alerts and flagged content
- [ ] Build settings pages:
  - [ ] Profile settings
  - [ ] Subscription management
  - [ ] Notification preferences
  - [ ] Child profile management
- [ ] Add quick actions panel (start focus, adjust limits)
- [ ] Implement localization/i18n (at least English + Macedonian)

### Access Control
- [ ] Add parent login requirement
- [ ] Implement session timeout
- [ ] Add "logout all devices" option
- [ ] Create audit log for dashboard actions

---

## 📱 8. Screen Time Management

### Free Tier
- [ ] Implement fixed 2-hour daily limit (no configuration)
- [ ] Add countdown warning at 15 min and 5 min remaining
- [ ] Implement automatic lockout when limit reached
- [ ] Show "blocked" page explaining limit reached

### Premium Tier
- [ ] Add fully configurable daily limits
- [ ] Build per-site/category time limits (e.g., 30 min TikTok)
- [ ] Add per-day limits (more time on weekends)

### General
- [ ] Implement daily reset at midnight (timezone-aware)
- [ ] Create usage warnings at 75% and 90% of limit
- [ ] Add screen time request feature (child can ask for more time)
- [ ] Build time extension approval workflow
- [ ] Add "break time" tracking (time away from screen)
- [ ] Implement idle detection (don't count inactive time)

---

## 🧩 9. Extension Improvements

### Onboarding
- [ ] Create first-run onboarding flow
- [ ] Add account linking via pairing code
- [ ] Implement child profile selection

### Security
- [ ] Add tamper protection (prevent uninstall without parent PIN)
- [ ] Detect if extension is disabled
- [ ] Add incognito mode handling

### UX Improvements
- [ ] Design prettier blocked page with:
  - [ ] Countdown timer if temporary block
  - [ ] Reason for block
  - [ ] "Request access" button
- [ ] Improve popup UI design
- [ ] Add offline mode with cached keyword list
- [ ] Fix extension icons (currently commented out in manifest.json)

### Technical
- [ ] Implement sync across browser profiles
- [ ] Add proper error handling for backend connection issues
- [ ] Improve screen time tracking accuracy
- [ ] Add support for multiple browser windows

---

## 🔔 10. Notifications & Alerts

- [ ] Set up email service (SendGrid, Resend, or AWS SES)
- [ ] Create email templates:
  - [ ] Welcome email
  - [ ] Password reset
  - [ ] Flagged content alert
  - [ ] Daily/weekly summary
- [ ] Add push notifications via Web Push API
- [ ] Create in-app notification system for dashboard
- [ ] Build daily/weekly summary email reports
- [ ] Add instant alerts for critical content categories (self-harm, predators)
- [ ] Implement notification preferences (what to receive, when)
- [ ] Add SMS alerts for critical notifications (optional, premium)

---

## 🛡️ 11. Security & Compliance

### Current Issues to Fix
- [ ] `cors_allowed_origins="*"` → specify exact allowed origins
- [ ] `allow_unsafe_werkzeug=True` → remove for production
- [ ] No HTTPS enforcement
- [ ] No input validation on API endpoints
- [ ] Hardcoded `BACKEND_URL` everywhere

### Security Improvements
- [ ] Add HTTPS enforcement and secure cookies
- [ ] Implement rate limiting on all API endpoints (Flask-Limiter)
- [ ] Add input validation and sanitization (marshmallow, pydantic)
- [ ] Implement proper CORS configuration
- [ ] Add CSRF protection
- [ ] Set up audit logging for sensitive operations
- [ ] Add API key authentication for extension ↔ backend communication
- [ ] Implement request signing

### Compliance
- [ ] Ensure COPPA compliance (critical for child data):
  - [ ] Parental consent verification
  - [ ] Data minimization
  - [ ] No behavioral advertising to children
- [ ] Add GDPR compliance:
  - [ ] Data export feature
  - [ ] Right to deletion
  - [ ] Privacy policy
  - [ ] Cookie consent
- [ ] Create Terms of Service
- [ ] Add privacy policy page
- [ ] Implement data retention policies

### API Best Practices
- [ ] Add API versioning (`/api/v1/...`)
- [ ] Implement proper error responses (not raw stack traces)
- [ ] Add request/response logging
- [ ] Create API documentation (OpenAPI/Swagger)

---

## 📝 12. Testing & Documentation

### Testing
- [ ] Write unit tests for backend moderation logic
- [ ] Add integration tests for API endpoints
- [ ] Create E2E tests for extension functionality (Playwright/Puppeteer)
- [ ] Set up test coverage reporting
- [ ] Add pre-commit hooks for linting/testing

### Documentation
- [ ] Write API documentation (OpenAPI/Swagger)
- [ ] Create user guide / help center content
- [ ] Add inline code documentation
- [ ] Create deployment guide
- [ ] Write contributing guidelines
- [ ] Create architecture overview document

---

## 🚀 13. Nice-to-Have Features (Future)

- [ ] Build companion mobile app for parents (React Native/Flutter)
- [ ] Add location tracking for devices (with consent)
- [ ] Implement geofencing (different rules at school vs home)
- [ ] Add app/website usage insights with AI recommendations
- [ ] Build family chat feature within SafeSpace
- [ ] Create achievement system for kids (rewards for healthy usage)
- [ ] Add support for Firefox extension port
- [ ] Implement browser history monitoring (with consent)
- [ ] Add YouTube content filtering (block specific channels/categories)
- [ ] Create "panic button" for kids to alert parents

---

## 🔧 14. Immediate Code Fixes

These should be addressed before any production deployment:

### Backend (`backend/app.py`)
- [ ] Remove `allow_unsafe_werkzeug=True` (line 292)
- [ ] Fix CORS configuration - replace `cors_allowed_origins="*"` with specific origins
- [ ] Add environment variable for backend URL
- [ ] Pin versions in `requirements.txt` (currently unpinned)
- [ ] Add proper logging (replace print statements)

### Extension
- [ ] Remove hardcoded `BACKEND_URL = "http://localhost:5000"` - use config
- [ ] Uncomment and fix extension icons in `manifest.json`
- [ ] Add error boundaries and fallback UI

### Dashboard
- [ ] Remove hardcoded backend URL in `dashboard.js`
- [ ] Add proper error handling for failed API calls
- [ ] Add loading states

---

## 📅 Suggested Priority Order

### Phase 1: Foundation (Weeks 1-2)
1. Database setup
2. Authentication system
3. Fix immediate code issues
4. Basic security hardening

### Phase 2: Core Features (Weeks 3-4)
1. Subscription tiers (without payment initially - manual)
2. AI moderation integration
3. Screen time limits
4. Focus mode presets

### Phase 3: Premium Features (Weeks 5-6)
1. Scheduling system
2. Custom domain lists
3. Multi-child support
4. Dashboard redesign

### Phase 4: Monetization (Weeks 7-8)
1. Payment integration
2. Billing management
3. Upgrade flows
4. Trial system

### Phase 5: Polish (Weeks 9-10)
1. Notifications
2. Reports and exports
3. Testing
4. Documentation

---

## 💡 Tips for Success

1. **Start with parents' involvement for payments** - it's the safest and most compliant route
2. **MVP first** - launch with core features, add premium later
3. **Get early feedback** - find 5-10 families to beta test
4. **Focus on safety** - this is a parental control app, security is paramount
5. **Document everything** - you'll thank yourself later

---

*Last updated: December 2024*

