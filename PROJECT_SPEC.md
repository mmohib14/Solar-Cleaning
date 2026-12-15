# McLean Solar Wash — Project Specification

## 1. Overview & Strict Guardrails
- **Business**: McLean Solar Wash — solar panel cleaning, critter/squirrel guard installation, gutter cleaning, window washing, and solar maintenance plans serving exclusively **McLean, Virginia** (Fairfax County ZIP codes `22101` and `22102`).
- **Contact Policy**: Customers reach the company **only by phone call** (`tel:` links + large readable desktop phone number + fixed mobile bottom bar with Call Now and Request a Call Back). No WhatsApp, no live chat, no customer-facing email link. Outbound automated emails only.
- **No Fabricated Claims**: No guaranteed efficiency percentage gains, no invented street addresses, no unverified "licensed/insured" trust badges, no fabricated reviews/ratings, and no publicly exposed placeholder calculator prices.

## 2. Technology Stack (No React / Vue / Angular / Next / Python)
- **Templating & Frontend**: Server-rendered HTML5 via **EJS** (`/views`), custom **CSS3** design system (`/public/css/design-system.css`) with self-hosted `Plus Jakarta Sans` and `JetBrains Mono` fonts, and **vanilla ES modules** (`/public/js/*.js`).
- **Backend**: Single **Node.js + Express** server (`server.ts`) serving both SSR pages and REST APIs under one domain.
- **Database & Migrations**: **MySQL** (`mysql2/promise`) + **Knex** migrations in `/migrations` (with clean local preview fallback to Node built-in `node:sqlite` `./data/mclean_solar.db` when MySQL env vars are unset), covering 14 tables: `users`, `customers`, `leads`, `services`, `bookings`, `reviews`, `pricing`, `settings`, `plans`, `call_logs`, `consents`, `uploads`, `leadsmart_sync_logs`, `jobs`.
- **Background Worker**: Separate process (`jobs/worker.ts`) polling the `jobs` queue for LeadSmart sync retries (exponential backoff), outbound emails, and `America/New_York` appointment reminders.
- **Storage & Security**: Customer uploads validated by Zod/Multer, stripped of EXIF/GPS metadata with `sharp`, and stored via S3-compatible `@aws-sdk/client-s3` (or `uploads` DB blob when S3 env vars are unset). Admin sessions use signed `httpOnly` cookies, CSRF protection, bcrypt passwords, login lockouts, password reset tokens, and optional TOTP 2FA.

## 3. Delivery Phases
1. **Phase 1**: Folder structure, central config, 14-table migrations, DB adapter, auth/security middleware, `PROJECT_SPEC.md`, `PROGRESS.md`.
2. **Phase 2**: Core SSR pages (Home, Residential, Commercial, Critter Guards, Pricing, FAQ, Contact, 404/500), design system, animations, SEO foundation.
3. **Phase 3**: The ONE Form partial + client/Zod validation + TCPA consent, S3 + EXIF removal, owner-gated Calculator, LeadSmart adapter, outbound emails, separate worker process.
4. **Phase 4**: Secure Admin Dashboard (Overview, Leads, Log a Phone Call, Missed-Call Follow-ups, Services/Pricing/Plans, Review moderation, Settings, Request-a-Review template, 2FA).
5. **Phase 5**: Second-wave pages (Gutter Cleaning, Window Washing, Maintenance Plans, About, Gallery, Service Areas hub, 10-article Blog, 5 verified McLean neighborhood pages, Privacy Policy, Terms & Conditions).
6. **Phase 6**: Structured data validation, performance/security audit, automated `node:test` + Playwright E2E browser verification, and operational checklists in `README.md`.
