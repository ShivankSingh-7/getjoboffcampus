# Get Jobs Offcampus

A mobile-first, SEO-focused job discovery and career preparation platform for Indian students, fresh graduates, and early-career professionals.

Built as a monorepo with:
- **Frontend (`frontend/`):** Next.js (App Router), React, TypeScript, Tailwind CSS v4, Lucide icons, same-origin runtime `/api/*` proxy for cookie auth.
- **Backend (`backend/`):** Node.js LTS, Express, TypeScript, MongoDB Atlas (Mongoose), Cloudinary storage abstraction, Zod validation, HttpOnly JWT access + rotating revocable refresh tokens, CSRF double-submit + Origin validation.

## Prerequisites
- Node.js `>= 20` (tested with Node 24)
- npm `>= 10`
- MongoDB Atlas database (or local MongoDB instance)
- Cloudinary account (for production image/PDF uploads; non-production falls back safely to local disk `backend/uploads-demo/`)

## Quick Start

1. **Install dependencies**
   ```bash
   npm run install:all
   ```

2. **Configure environment files** (copy placeholders, never commit real `.env` files)
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```
   Fill `MONGODB_URI`, distinct 32+ char random values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`, and (optionally) `CLOUDINARY_*` values in `backend/.env`.

3. **Provision the 3 individual editorial admin accounts** (never uses default passwords)
   Set `ADMIN1_NAME`, `ADMIN1_EMAIL`, `ADMIN1_PASSWORD` (and `ADMIN2_*`, `ADMIN3_*`) in your local shell or `.env`, then run:
   ```bash
   npm run provision:admins
   ```

4. **Optional — seed local development sample fixtures**
   Strictly refused when `NODE_ENV=production`:
   ```bash
   npm run seed
   ```

5. **Run dev servers** (two terminals)
   ```bash
   npm run dev:backend   # http://localhost:5000
   npm run dev:frontend  # http://localhost:3000
   ```

## Scripts

| Command | Description |
|---|---|
| `npm run build` | Type-compile backend and build Next.js production frontend |
| `npm run typecheck` | Run strict `tsc --noEmit` on both backend and frontend |
| `npm test` | Run backend Vitest unit & HTTP security test suite |
| `npm run test:e2e` | Run Playwright end-to-end tests against a running frontend |
| `npm run seed` | Seed local development sample companies/jobs/resources |
| `npm run provision:admins` | One-time provisioning of 3 individual admin accounts |

## Cloudinary PDF Delivery Setting
To let guests preview/download published PDF study resources via Cloudinary:
1. Log in to your Cloudinary Dashboard → **Settings** → **Security**.
2. Enable **"Allow delivery of PDF and ZIP files"**.
3. Draft/unpublished PDFs remain `authenticated` (signed/private); publishing updates visibility to `public`.

## Job Lifecycle Rules (`Asia/Kolkata`)
Editorial state (`DRAFT`, `SCHEDULED`, `PUBLISHED`, `WITHDRAWN`) is stored separately from live derived lifecycle status:
- **ACTIVE:** Published, no expiry override, deadline > 2 IST calendar days away (or `OPEN_UNTIL_FILLED` / `NOT_DISCLOSED`).
- **CLOSING_SOON:** Final 2 calendar days before/on last eligible date in `Asia/Kolkata` (inclusive through `23:59:59.999+05:30`).
- **EXPIRED:** Deadline passed or manually expired. Apply Now is disabled immediately, `JobPosting` JSON-LD is removed, and the listing shows an expired notice for 48 hours.
- **ARCHIVED:** 48 hours after expiry (or manual archive). Excluded from active listings and sitemap; old URL remains accessible with alternatives.

## Documentation
- [PRODUCT.md](PRODUCT.md) — Business overview, operating model, KPIs, and product roadmap
- [docs/API.md](docs/API.md) — REST API reference
- [docs/SCHEMA.md](docs/SCHEMA.md) — MongoDB collections & indexes
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Deployment, reverse proxy, scheduler, backups, Blogger migration
- [docs/OWNER_CHECKLIST.md](docs/OWNER_CHECKLIST.md) — Required owner configuration before public launch
