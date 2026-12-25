# Get Jobs Offcampus — Product & Business Overview

**Get Jobs Offcampus** is a mobile-first, SEO-driven **job discovery and career preparation platform** built for Indian students, fresh graduates, and early-career professionals.

Rather than functioning as a noisy recruiter marketplace or pay-walled job board, the platform focuses on two core promises:

1. **Trustworthy, direct job discovery** — Every listing is editorially verified against an official employer source, with permanent shareable URLs and zero login walls, countdown timers, or forced ad clicks blocking the official `Apply Now` destination.
2. **Preparation alongside discovery** — Free, original, skill-tagged cheat sheets, short notes, interview guides, and career roadmaps are surfaced right where candidates need them: on the matching job detail pages and across the study portal.

---

## 1. Audience & Primary Distribution Channels

- **Core Audience:** Engineering, CS/IT, data, analytics, and graduate students across India (freshers, interns, and 0–3 year professionals).
- **Primary Acquisition Channels:**
  - Short-form video & social sharing (Instagram Reels, YouTube)
  - Direct community broadcast channels (WhatsApp Channel, Telegram Channel)
  - Organic search (Google Search & Google Jobs `JobPosting` structured data)
- **Permanent Shareable Links:** Every published job gets an immutable, human-readable slug (e.g., `/jobs/company-role-year-xxxxxx`) that remains stable even if editorial copy is refined later.

---

## 2. Business Rules & Monetization Principles

- **Zero Friction for Candidates:** Browsing jobs, viewing details, clicking `Apply Now`, reading study guides, and downloading PDF resources are all **100% free and accessible without an account**.
- **Optional User Accounts:** Registered users gain bookmarks, skill/batch preferences, and an in-app matching feed. No resume uploads, phone numbers, or fees are ever required.
- **Sustainable Monetization (Planned):**
  - Future display monetization (e.g., Google AdSense) is architected behind an explicit feature flag (`ADSENSE_ENABLED=false` by default) with non-intrusive placement so ads never compete with core `Apply Now` or `Download` actions.
  - Long-term growth levers include sponsored original study guides, verified partner workshops, and newsletter/alert sponsorships once organic scale warrants them.
- **Honest Attribution:** Outbound `Apply Now` and `Download` counters measure **clicks**, never falsely represented as confirmed employer applications or completed downloads.

---

## 3. Core Platform Architecture

| Layer | Technology | Role |
|---|---|---|
| **Web Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS | Fast SSR public pages for SEO/social previews, accessible mobile-first UI, Editorial Admin portal, and same-origin `/api/*` proxy for cookie auth |
| **REST API** | Node.js LTS, Express, TypeScript, Zod | Thin controllers, centralized error handling, lifecycle engine (`Asia/Kolkata`), duplicate detection, skill-matching, and security middleware |
| **Database** | MongoDB Atlas (Mongoose) | Single source of truth for jobs, companies, resources, assets metadata, bookmarks, reports, audit logs, and minimal aggregate analytics |
| **Media Storage** | Cloudinary (via provider-neutral `StorageService`) | Images & PDF learning materials with strict magic-byte validation and draft/public visibility controls; designed for seamless future migration (e.g., Cloudflare R2) |
| **Auth & Security** | HttpOnly JWT (`15m`) + rotating revocable refresh tokens + CSRF double-submit + `bcryptjs` | Safe cookie-based auth, RBAC (`USER`, `ADMIN`, `OWNER`), rate limiting, Helmet/CSP, strict HTML sanitization, SSRF/open-redirect protection |

---

## 4. Editorial Operating Model

Built for a lean **3-person editorial team** publishing verified opportunities daily:

1. **Company Profiles** — Reusable company records prevent duplicate logo uploads and inconsistent descriptions.
2. **Guided Job Template (Sections A–G)** — Covers basic details, eligibility, sanitized rich text, official HTTPS source verification, duplicate detection, media uploads, skill-linked preparation resources, and SEO metadata.
3. **Deterministic Lifecycle Engine (`Asia/Kolkata`)** — Editorial state (`DRAFT`, `SCHEDULED`, `PUBLISHED`, `WITHDRAWN`) is decoupled from live derived status:
   - `ACTIVE` → `CLOSING_SOON` (final 2 IST calendar days) → `EXPIRED` (48 hours; `Apply Now` disabled & `JobPosting` schema removed immediately) → `ARCHIVED` (excluded from active listings & sitemap while preserving the URL with alternatives).
4. **Community Moderation & Auditability** — Reader-submitted job reports feed an Admin moderation queue; sensitive editorial actions are recorded in `AuditLog`.
5. **Account Security** — Individual admin accounts (no shared logins), role-based access control, and self-service password rotation under **Admin → Settings**.

---

## 5. Key Metrics & KPIs

- Published active jobs & study resources count
- Editorial turnaround time from official posting to live share link
- Aggregate job views & outbound `Apply Now` click-throughs
- Study resource views, PDF download clicks, and job-to-preparation conversion (`Prepare for This Role` popup)
- Top sanitized referral sources (WhatsApp, Telegram, Instagram, organic search)
- Most-searched skills (informs editorial roadmap for new cheat sheets and roadmaps)

---

## 6. Product Roadmap

- **Phase 1 — Foundation MVP *(Complete)***
  - Public SSR discovery portal, permanent shareable job links, filters, study portal with PDF preview/download, optional user accounts, 3-editor admin CMS, lifecycle engine, reports, aggregate analytics, SEO/JSON-LD, and security hardening.
- **Phase 2 — Growth & Retention**
  - Custom production domain & Search Console integration, 301 migration redirects from legacy Blogger URLs, Google Indexing API for eligible active `JobPosting` URLs, and email alerts / password-reset emails via a transactional mail provider.
- **Phase 3 — Scale & Monetization**
  - Refined editorial analytics & cohort retention, non-intrusive AdSense enablement (post-approval), optional "Request Preparation Material" reader workflow, and cloud storage optimization (Cloudflare R2 evaluation if bandwidth scales).
- **Phase 4 — Platform Expansion**
  - Deeper skill-track roadmaps, curated employer hiring calendars for Indian campus/off-campus cycles, and verified community partnerships.

---

## 7. Repository & Governance Standards

- **No secrets in Git:** `.env`, `.env.local`, API keys, database URIs, private keys, and service-account files are strictly gitignored. Use `backend/.env.example` and `frontend/.env.example` as templates.
- **No fabricated live data:** Development seed scripts refuse to execute in production (`NODE_ENV=production`).
- **Branch discipline:** Keep `main` production-ready; develop features on focused branches before merging.
- **Legal & Trust:** Get Jobs Offcampus is an independent platform and is not affiliated with listed employers. Privacy, Terms, and Disclaimer documents must be reviewed by the business owner before public launch.
