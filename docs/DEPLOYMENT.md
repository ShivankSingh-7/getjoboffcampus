# Deployment, Operations & Migration Guide

## Architecture
- **Next.js Frontend** (Node.js host, e.g., Render, Railway, VPS, Fly.io):
  - Build: `npm --prefix frontend run build`
  - Start: `npm --prefix frontend run start`
  - Runtime env: `API_INTERNAL_URL`, `NEXT_PUBLIC_SITE_URL`
  - Same-origin `/api/*` route handler proxies browser requests directly to `API_INTERNAL_URL`, preserving HttpOnly cookies and `Set-Cookie` headers cleanly across hosts.
- **Express Backend API** (Node.js host):
  - Build: `npm --prefix backend run build`
  - Start: `npm --prefix backend run start`
  - Required production env: `NODE_ENV=production`, `MONGODB_URI`, distinct `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (32+ chars), `FRONTEND_ORIGIN`, `PUBLIC_SITE_URL`, `COOKIE_SECURE=true`, `CLOUDINARY_*`.
  - Refuses to boot in production if `DEMO_MODE=true` or secrets are missing/weak.
- **MongoDB Atlas:** Enable IP allowlisting / VPC peering and create a least-privilege app database user. Never expose Atlas directly to clients.
- **Cloudinary:** Separate development and production cloud/folders; enable "Allow delivery of PDF and ZIP files" in Security settings; monitor free-plan credits manually (no auto-upgrades).

## Scheduler
The backend runs an idempotent maintenance interval (`ENABLE_SCHEDULER=true`, default `60000ms`) that atomically publishes due `SCHEDULED` jobs/resources and persists `archivedAt` 48 hours after expiry. Because live status is also computed dynamically on every read and `/apply` check, expired jobs can never accept clicks even if the scheduler lags.

## Backups & Rollback
- Schedule automated MongoDB Atlas snapshots (daily) and verify restore drills quarterly.
- Export `assets` collection mapping whenever migrating media providers (e.g., future Cloudinary → Cloudflare R2 migration: copy objects preserving `storageKey`, update `provider` and delivery URL builder in `StorageService` without altering `/jobs/:slug` or `/resources/:slug`).
- Keep previous release artifact/image tagged for rapid rollback.

## Blogger Migration Plan
1. Export old Blogger sitemap / URL inventory (owner to supply domain + redirect access).
2. Map high-value old job posts to matching `/jobs/[slug]` or `/resources/[slug]` routes via `301` permanent redirects.
3. Verify canonical URLs, `robots.txt`, and `sitemap.xml` in Google Search Console.
4. Submit eligible active job pages for indexing; never promise immediate ranking.

## Required Owner Configuration Before Launch
- Final custom domain & canonical URL (`PUBLIC_SITE_URL`, `NEXT_PUBLIC_SITE_URL`)
- Three real admin accounts provisioned via `npm run provision:admins`
- Real YouTube & Instagram URLs in Admin → Settings (WhatsApp & Telegram verified defaults are already set)
- Public contact email in Admin → Settings
- Legal review of `/privacy`, `/terms`, and `/disclaimer`
- Rotate any previously exposed MongoDB / Cloudinary credentials
- Google Search Console verification & optional Indexing API service account
- Optional email provider (for password resets & job alert emails) and AdSense approval flag
