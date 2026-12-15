# McLean Solar Wash — Full-Stack Web Application & Operations Guide

Server-rendered **EJS + HTML5 + CSS3 + Vanilla ES Modules** web application backed by **Node.js + Express**, **MySQL 8.0** (with SQLite local preview fallback), a standalone **background worker process**, **S3-compatible photo storage with EXIF stripping**, and **LeadSmart CRM** integration—built without React, Next.js, Vue, Angular, or Python.

---

## 1. Architecture & Directory Map
- `/config` — Central editable site configuration (`siteConfig.ts`) and Knex config (`knexfile.ts`).
- `/migrations` — MySQL/SQLite migrations (`001_initial_schema.ts`, `schema.mysql.sql`, `run.ts`) covering 14 tables (`users`, `customers`, `leads`, `services`, `bookings`, `reviews`, `pricing`, `settings`, `plans`, `call_logs`, `consents`, `uploads`, `leadsmart_sync_logs`, `jobs`).
- `/models` — Parameterized SQL client (`database.ts`), idempotent baseline seeder (`seedData.ts`), and content repository (`contentModel.ts`).
- `/middleware` — Signed `httpOnly` cookie auth + session version validation (`authMiddleware.ts`), double-submit + Origin CSRF guard (`csrfMiddleware.ts`), rate limits (`rateLimitMiddleware.ts`), and custom `404`/`500` error pages (`errorMiddleware.ts`).
- `/services` — Zod schemas (`validationSchemas.ts`), quote calculator (`calculatorService.ts`), Sharp EXIF removal + S3 upload (`storageService.ts`), LeadSmart adapter (`leadsmartAdapter.ts`), Resend/SMTP email + `America/New_York` DST formatter (`emailService.ts`), Turnstile (`turnstileService.ts`), SEO JSON-LD (`seoService.ts`), and job queue (`jobQueueService.ts`).
- `/jobs` — Standalone background worker process (`worker.ts`) processing LeadSmart sync retries (exponential backoff), outbound emails, and 24h appointment reminders.
- `/controllers` & `/routes` — Page, public lead API, Admin CRM/2FA/settings API, and SEO (`sitemap.xml`, `robots.txt`, 301 redirects).
- `/views` — EJS partials (`/views/partials/*`), public/neighborhood/blog/legal pages (`/views/pages/*`), and admin templates (`/views/admin/*`).
- `/public` — Custom CSS3 design system (`css/design-system.css`), self-hosted Latin `.woff2` fonts (`fonts/*`), WebP images (`images/*`), and vanilla ES modules (`js/*.js`).
- `/tests` — `node:test` unit suites (`validation.test.ts`, `calculator.test.ts`, `security.test.ts`).

---

## 2. Installation & Local Development
1. Copy `.env.example` to `.env` and set your secrets (`SESSION_SECRET`, `MYSQL_*`, `S3_*`, `TURNSTILE_*`, `LEADSMART_API_*`, `RESEND_API_KEY` or `SMTP_*`, `OWNER_NOTIFICATION_EMAIL`, `GA4_MEASUREMENT_ID`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run database migrations & baseline seed:
   ```bash
   npm run migrate
   ```
4. Start the web server (port `3000`):
   ```bash
   npm run dev
   ```
5. Start the standalone background worker in a second terminal/process:
   ```bash
   npm run worker
   ```

---

## 3. Initial Admin Account & Security Notes
- Visit `/admin/login` after first boot. When no admin exists in `users` and `ADMIN_PASSCODE` is unset, an inline **Initial Admin Setup** form lets you create your owner account (hashed with `bcrypt` cost 12).
- **Lockout & Reset**: Accounts lock for 15 minutes after 5 failed attempts; `/admin/login` includes a single-use password reset flow (`email_password_reset` queued to worker).
- **Optional 2FA (TOTP)**: Inside `/admin` -> **Settings & Security**, click **Generate 2FA Secret**, scan/enter the base32 key into any authenticator app, and verify a 6-digit code to enable.
- **Public Quote Calculator Gate**: The calculator on `/pricing` stays hidden automatically until you save real rates and click **Publish Real Prices & Enable Calculator** inside `/admin` -> **Calculator & Pricing**.

---

## 4. Vercel Deployment
1. Import the repository into Vercel. The root `app.ts` exports the Express app; Vercel serves `/public` assets from its CDN and bundles the EJS templates, image manifest, and MySQL schema with the function.
2. Use **Node.js 24.x** (also specified in `package.json`). The configured build command is `npm run build`.
3. Add these environment variables in **Project Settings -> Environment Variables** for each deployment environment:
   - Required: `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`, `SESSION_SECRET`
   - Set `APP_URL` to the canonical production URL, such as `https://mcleansolarwash.com`.
   - Generate a stable `SESSION_SECRET` with at least 32 characters. Keep it unchanged across deployments and instances.
   - Configure `RESEND_API_KEY` or the `SMTP_*` settings and `OWNER_NOTIFICATION_EMAIL` for email delivery.
   - Configure `S3_*` for object storage, `TURNSTILE_*` for spam protection, and CRM/analytics settings as needed.
4. Provision a reachable MySQL 8 database and allow connections from Vercel (or use Vercel Secure Compute). Vercel's filesystem is not persistent, so this deployment rejects SQLite fallback. The database account needs the privileges required to create the application's tables on first startup.
5. After deployment, verify `https://your-domain/api/health`, `/admin/login`, and a public quote form. Create the initial admin account from `/admin/login`.

### Background jobs on Vercel
Vercel does not keep `npm run worker` running as a continuous process. The app exposes a protected `GET /api/cron/worker` endpoint; set a random `CRON_SECRET` of at least 32 characters in Vercel and configure a schedule to send `Authorization: Bearer <CRON_SECRET>`.

For Vercel Pro, a once-per-minute Cron Job can be added to `vercel.json`:
```json
{
  "crons": [
    { "path": "/api/cron/worker", "schedule": "* * * * *" }
  ]
}
```
Hobby Cron Jobs run only once per day, which is not suitable for prompt lead emails or CRM sync. On Hobby, run `npm run worker` on a separate persistent worker service connected to the same MySQL database.

## 5. Production Deployment (Single Server + Reverse Proxy + HTTPS)
Run two processes under `systemd` or `pm2`:
1. `NODE_ENV=production PORT=3000 npm start` (Express SSR + REST API)
2. `NODE_ENV=production npm run worker` (Standalone background queue worker)

Example **Nginx** reverse proxy with HTTPS termination:
```nginx
server {
    listen 80;
    server_name mcleansolarwash.com www.mcleansolarwash.com;
    return 301 https://mcleansolarwash.com$request_uri;
}

server {
    listen 443 ssl http2;
    server_name mcleansolarwash.com;

    ssl_certificate     /etc/letsencrypt/live/mcleansolarwash.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mcleansolarwash.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

---

## 6. Email Authentication Checklist (SPF, DKIM, DMARC)
Before sending customer confirmations from `@mcleansolarwash.com`:
1. **SPF**: Add a TXT record at `@` authorizing your Resend or SMTP provider (for example, `v=spf1 include:_spf.resend.com ~all` or your SMTP host include).
2. **DKIM**: Add the CNAME/TXT DKIM keys generated by Resend or your mail provider so every message passes cryptographic domain signing.
3. **DMARC**: Add `_dmarc` TXT record (`v=DMARC1; p=quarantine; rua=mailto:dmarc@mcleansolarwash.com; adkim=s; aspf=s`), tightening to `p=reject` once delivery logs confirm 100% alignment.

---

## 7. Automated Daily MySQL Backups & Restore Test
Schedule an encrypted daily `mysqldump` via server cron or systemd timer (outside the Node web process):
```bash
# Daily at 02:30 AM ET
30 2 * * * mysqldump --single-transaction --routines --triggers -u "$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" | gzip > /var/backups/mclean_solar_$(date +\%F).sql.gz
```
**Monthly Restore Drill (Documented Test)**:
1. Provision a scratch verification schema: `mysql -e "CREATE DATABASE mclean_solar_restore_test;"`
2. Import latest archive: `gunzip -c /var/backups/mclean_solar_YYYY-MM-DD.sql.gz | mysql mclean_solar_restore_test`
3. Verify row counts across `leads`, `consents`, `customers`, `bookings`, and `pricing`: `mysql mclean_solar_restore_test -e "SELECT COUNT(*) FROM leads; SELECT COUNT(*) FROM consents;"`
4. Drop scratch DB after logging verification timestamp.

---

## 8. API Endpoints Reference
- `GET /api/health` — Database liveness probe.
- `GET /api/cron/worker` — Secret-protected scheduled queue and appointment-reminder worker.
- `GET /api/services`, `GET /api/plans`, `GET /api/reviews` — Public services, plans, and admin-approved reviews only.
- `GET /api/pricing` — Returns `{ published: false, pricing: [] }` until owner enables pricing; otherwise returns pricing rules.
- `POST /api/leads` — Multipart form submission (Turnstile, CSRF, rate limit, Zod validation, TCPA `consents` audit log, Sharp EXIF stripping + S3 upload, queued emails & LeadSmart sync).
- `POST /api/admin/auth/{bootstrap,login,logout,forgot-password,reset-password}` — Cookie-based admin authentication.
- `GET/PATCH/DELETE /api/admin/leads*`, `GET/POST /api/admin/calls`, `PUT /api/admin/{services,pricing,plans,settings}`, `POST /api/admin/pricing/publish`, `PATCH /api/admin/reviews/:id`, `POST /api/admin/2fa/{setup,enable,disable}`, `POST /api/admin/jobs/run-once`.

---

## 9. Local SEO, Google Business Profile & McLean Citation Checklists

### Rich Results Validation
1. Deploy or tunnel the site publicly over HTTPS and test `/`, `/residential-cleaning`, `/faq`, and `/blog/solar-panel-cleaning-cost-mclean-va` in **Google's Rich Results Test**.
2. Confirm valid `HomeAndConstructionBusiness`, `BreadcrumbList`, `Service`, `FAQPage`, and `Article` entities with zero invented addresses or fabricated review ratings.

### Google Business Profile (Service-Area Setup)
- Verify as a **Service-Area Business** (hide street address if no staffed storefront; set service areas to **McLean, VA**, **22101**, **22102**).
- Primary Category: **Solar Panel Cleaning Service** (or closest available local trade category); Secondary Categories: **Window Cleaning Service**, **Gutter Cleaning Service**.
- Add exact matching phone number, call hours (`Mon–Sat 8:00 AM–6:30 PM ET`), UTM-tagged website link (`https://mcleansolarwash.com/?utm_source=google&utm_medium=organic&utm_campaign=gbp`), service list, before/after equipment photos, and weekly seasonal updates (oak pollen, squirrel proofing).
- After completed jobs, use Admin -> **Review Invite** to email/text customers your review request link and reply promptly to every review.

### Consistent NAP Citation Checklist (Identical Name, Service Area, Phone Everywhere)
- Google Business Profile
- Bing Places for Business
- Apple Business Connect
- Yelp
- Nextdoor (McLean / Langley / Chesterbrook neighborhoods)
- Angi / HomeAdvisor
- Thumbtack
- Better Business Bureau (BBB Metro Washington DC & Eastern PA)
- Facebook Business Page
- Fairfax County & McLean Chamber of Commerce / Local Directories

### Ethical Local Link-Building Ideas
- Sponsor local McLean youth sports teams, Langley/McLean school PTA events, or community cleanups.
- Partner with Northern Virginia solar installation & roofing contractors for referral exchanges (post-install maintenance & critter guard referrals).
- Contribute seasonal pollen/bird-nesting guides to McLean HOA newsletters (Chesterbrook, Woodside Estates, Salona Village).

---

## 10. Testing Instructions
- Run backend unit tests: `npm test`
- Run TypeScript & static asset build check: `npm run build`
- Run full end-to-end Playwright flows against `http://localhost:3000`.
