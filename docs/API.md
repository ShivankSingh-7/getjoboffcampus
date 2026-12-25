# REST API Reference (`/api/v1`)

All responses use a consistent JSON envelope:
- Success: `{ "ok": true, "data": ..., "meta": { ... } }`
- Error: `{ "ok": false, "error": { "code": "...", "message": "...", "details": ... }, "requestId": "..." }`

## Public Endpoints
- `GET /health` — Health status (no secrets leaked)
- `GET /public/settings` — Public non-secret settings (social links, categories, skills, ads flag)
- `GET /public/sitemap` — Indexable published active jobs & resources for `sitemap.xml`
- `GET /categories` — Job categories, resource categories, employment types, work modes
- `GET /search?q=` — Combined search across active jobs and published resources
- `GET /jobs` — Paginated job list (`q`, `location`, `category`, `type`, `segment`, `workMode`, `batch`, `skill`, `minExp`, `maxExp`, `qualification`, `branch`, `minSalary`, `closingSoon`, `featured`, `status=active|recent-expired`, `sort=newest|deadline`, `page`, `limit`)
- `GET /jobs/:slug` — Permanent job detail + matched published resources + similar active jobs + `redirectToSlug` alias hint
- `GET /jobs/:slug/related` — Similar active jobs
- `GET /jobs/:slug/resources` — Skill-matched published preparation resources
- `GET /jobs/:slug/apply` — Server-authorized `302` redirect to stored official HTTPS apply URL (rechecks active status, returns `410` if expired/archived, records click non-blocking)
- `GET /resources` — Paginated study resources (`q`, `category`, `skill`, `topic`, `level`, `format`, `page`, `limit`)
- `GET /resources/:slug` — Resource HTML body, external links, attribution, related resources, matching active jobs
- `GET /resources/:slug/download` — Guest PDF download (`?preview=1` for inline preview)
- `POST /reports` — Submit a job report (rate-limited: 10/hour)
- `POST /analytics/events` — Minimal allowlisted aggregate analytics events (rate-limited)

## Authentication (`/api/v1/auth`)
- `POST /auth/register` — Creates `USER` account (never accepts role from client), sets HttpOnly cookies + CSRF token
- `POST /auth/login` — Authenticates user/admin, sets HttpOnly access (`15m`), rotating refresh (`14d`), and CSRF cookies
- `POST /auth/refresh` — Rotates refresh token; detects reuse and revokes token family
- `POST /auth/logout` — Revokes current refresh token and clears cookies
- `POST /auth/logout-all` — Revokes all sessions for the current user
- `POST /auth/forgot-password` — Honest disabled notice when `EMAIL_ENABLED=false`
- `GET /auth/me` — Current session user (requires auth)
- `DELETE /auth/me` — Deletes standard user account, bookmarks, and sessions

## Authenticated User (`/api/v1/me`)
- `GET /me/bookmarks` — Saved jobs & resources with live lifecycle status
- `POST /me/bookmarks` — Add bookmark (`{ targetType, targetId }`)
- `DELETE /me/bookmarks/:targetType/:targetId` — Remove bookmark
- `PATCH /me/preferences` — Update display name, skills, locations, batch years, alert consent
- `GET /me/matches` — In-app matching active jobs feed

## Admin Endpoints (`/api/v1/admin`, requires `ADMIN` or `OWNER` + CSRF token on mutations)
- `GET /admin/dashboard` — Overview counts, recent jobs, recent audit activity
- `GET/POST/PUT/DELETE /admin/companies` — Company CRUD (delete blocked if referenced by jobs)
- `GET /admin/jobs`, `GET /admin/jobs/:id`, `POST /admin/jobs`, `PUT /admin/jobs/:id`
- `POST /admin/jobs/check-duplicates` — Checks company + normalized title + externalRef/canonical applyUrl
- `POST /admin/jobs/suggest-resources` — Live skill-overlap resource suggestions
- `POST /admin/jobs/:id/publish`, `/schedule`, `/expire` (`{ archive?: boolean }`), `/reopen`, `/withdraw`
- `GET/POST/PUT /admin/resources`, `POST /admin/resources/:id/publish`, `/unpublish`, `/schedule`
- `POST /admin/assets/upload` — Authenticated multipart upload with magic-byte verification (JPEG/PNG/WebP/PDF)
- `DELETE /admin/assets/:id` — Deletes unreferenced asset
- `GET /admin/reports`, `PATCH /admin/reports/:id`
- `GET /admin/analytics?days=30`
- `GET/PUT /admin/settings`
- `GET /admin/audit-logs`
