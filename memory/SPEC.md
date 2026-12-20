# MOTIF — AI Creative & Technology Studio (portfolio + private CMS)

## Public site (no login)
Routes: / , /work, /work/:slug, /ai-films, /digital-solutions, /case-studies, /case-studies/:slug, /about, /contact, /privacy, /terms.
Every page (home, work, ai-films, digital-solutions, case-studies, about, contact) = ordered list of admin-managed **sections** (collection `pages`, defaults in backend/defaults.py). Section types render in frontend/src/components/site/Sections.tsx. System (essential) sections can be hidden but not deleted (server enforces).
Public API: /api/public/{projects|films|film_categories|solutions|case_studies}, /api/public/{projects|case_studies}/{slug}, /api/public/pages/{key} (visible sections only), /api/public/settings, POST /api/public/enquiries (honeypot `website`, 5/10min/IP rate limit). Only `published: true` items are returned.

## Admin (/admin, login /admin/login)
Single owner account, seeded from env ADMIN_USERNAME / ADMIN_INITIAL_PASSWORD on first boot (must_change_password banner). Cookie session `motif_admin_session` (httpOnly, SameSite=Lax, Secure on https), 7-day expiry, scrypt hashes, 5 failed logins / 15 min throttle. Every /api/admin/* route depends on require_admin (401 otherwise). No registration.
Admin API: /api/auth/{login,logout,me,change-password}; /api/admin/{collection} CRUD + /reorder; /api/admin/pages/{key} GET/PUT + /restore; /api/admin/settings GET/PUT; /api/admin/enquiries list/PATCH/DELETE; /api/admin/dashboard; /api/admin/media (upload multipart `file`, list ?q&kind, PUT details, POST /{id}/replace, DELETE ?force=true — 409 with usage if in use); /api/admin/backup (JSON export).

## Media
Emergent Object Storage (backend/storage.py, APP_NAME motif-studio) + local disk cache backend/media_cache (Range-capable FileResponse). Content references media as `/api/media/{id}`. GET /api/media/{id} serves publicly ONLY if referenced by published content / visible section / settings (lib/usage.py PUBLIC_MEDIA, recomputed after every admin write); otherwise 404 unless admin cookie. Limits: images 20 MB (auto-downscaled >2560px), videos 100 MB (MP4/WebM, served as uploaded).

## Seed data
Sample placeholder projects (7, one per category, 3 featured), 3 films, 5 film categories, 3 solutions, 1 case study template — all clearly titled "Sample …". External placeholder images (Unsplash) and videos (Pexels). Seeded once (meta.seeded).

## Enquiry statuses
New, Contacted, In Discussion, Won, Lost + private notes.

## Added (iteration 2)
- **Brand strip**: home section type `brands` (id `home-brands`, after hero; items = brand names, optional logo image). Slow marquee, pauses on hover. Seeded: NSE, Red Carpet, Raheja, L&T, Blink Once Photography. Addable on any page via the section manager.
- **Case study PDF**: GET /api/admin/case_studies/{id}/pdf (admin only, reportlab, branded MOTIF layout, cover + gallery images). "PDF" button on each row in Admin → Case Studies.
- **Enquiry email alerts**: Emergent managed email (backend/emailer.py, email_guard.py, sender name "MOTIF"). On each new enquiry a background task emails settings.contact.alert_email (default shivani.2147.singh@gmail.com) with name/company/service/budget/timeline/message + dashboard link; `alert_sent` stored on the enquiry. Toggle + address in Admin → Contact Details. alert_email is stripped from /api/public/settings.

## Added (iteration 3) — CRM
Admin → CRM (/admin/crm). Collection `crm_clients`: name, company, email, phone, service, source, stage (Lead | In Talks | Proposal Sent | Active Client | Past Client), deal_value (₹), next_follow_up (YYYY-MM-DD), notes, enquiry_id. API (admin only): GET/POST /api/admin/crm/clients (?q, ?stage), PUT/DELETE /api/admin/crm/clients/{id}, POST /api/admin/crm/from-enquiry/{enquiry_id} (idempotent), GET /api/admin/crm/summary (per-stage counts/values, open pipeline = Lead+In Talks+Proposal Sent, follow-ups due ≤ server today). Enquiry detail sheet has "Add to CRM".

## Added (iteration 4)
- **Showreel hero**: home hero `video_url` plays muted/looping with Play/Pause (`hero-showreel-play-toggle`) and Sound on/off (`hero-showreel-sound-toggle`) controls. Without a video the hero shows the poster image. Owner uploads it in Admin → Home Page → Hero.
- **Daily follow-up reminder**: `.emergent/crons.yml` job `crm-follow-ups` at 08:30 Asia/Kolkata → POST /api/cron/follow-ups (Bearer WEBHOOK_CRON_SECRET from backend/.env, idempotent on X-Webhook-Id via `cron_runs`, 202 ack + background work). Emails contact.alert_email the CRM contacts with next_follow_up ≤ today (IST, APP_TZ=Asia/Kolkata) excluding Past Client; no email when none due. Toggle `contact.followup_reminders` in Contact Details. Manual trigger: POST /api/admin/crm/send-reminder (CRM page button "Email today's reminder").
