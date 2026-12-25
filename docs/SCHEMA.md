# MongoDB Schema & Index Summary

## Collections
1. **users** — `normalizedEmail` (unique), `passwordHash` (`select: false`), `displayName`, `role` (`USER|ADMIN|OWNER`), `preferences`, `isActive`, `lastLoginAt`.
   - Indexes: `{ normalizedEmail: 1 }` (unique), `{ role: 1, isActive: 1 }`.
2. **refreshtokens** — Hashed refresh tokens, `familyId` for reuse detection, `revokedAt`, `expiresAt` (TTL cleanup 1 day after expiry).
   - Indexes: `{ tokenHash: 1 }` (unique), `{ userId: 1 }`, `{ familyId: 1 }`, `{ expiresAt: 1 }` (TTL).
3. **companies** — `name`, `normalizedName` (unique), `slug` (unique), `website`, `logoAssetId`, `logoUrl`, `summary`, `verifiedSourceUrl`.
   - Indexes: `{ normalizedName: 1 }` (unique), `{ slug: 1 }` (unique), text index on `name`, `summary`.
4. **jobs** — `companyId`, snapshots, immutable `slug` (locked on first publish), `slugAliases`, structured eligibility, sanitized HTML `sections`, `applyUrl`, `sourceUrl`, `externalRef`, `deadlineMode/deadlineAt/deadlineDateOnly/timezone`, `editorialState`, `manualExpiredAt`, `archivedAt`, `pinnedResourceIds`, `excludedResourceIds`, `featuredImage`, `galleryImages`, `seo`, `stats`, optimistic lock `version`.
   - Indexes: `{ slug: 1 }` (unique), `{ slugAliases: 1 }`, `{ editorialState: 1, publishedAt: -1 }`, `{ editorialState: 1, category: 1, publishedAt: -1 }`, `{ editorialState: 1, candidateSegment: 1, publishedAt: -1 }`, `{ editorialState: 1, employmentType: 1, publishedAt: -1 }`, `{ editorialState: 1, isFeatured: 1, publishedAt: -1 }`, `{ editorialState: 1, deadlineAt: 1 }`, `{ editorialState: 1, scheduledAt: 1 }`, `{ skills: 1 }`, `{ batchYears: 1 }`, `{ companyId: 1, normalizedTitle: 1 }`, weighted text index.
5. **resources** — `slug` (unique), `title`, `category`, `excerpt`, `bodyMarkdown`, sanitized `bodyHtml`, `tags`, `topic`, `level`, `format`, `pdfAssetId`, `thumbnailAssetId`, `externalLinks`, attribution, `editorialState`, `seo`, `stats`, `version`.
   - Indexes: `{ slug: 1 }` (unique), `{ editorialState: 1, publishedAt: -1 }`, `{ editorialState: 1, category: 1, publishedAt: -1 }`, `{ tags: 1 }`, `{ editorialState: 1, scheduledAt: 1 }`, text index.
6. **assets** — Provider-neutral metadata (`provider`, `providerPublicId`, `resourceType`, `format`, `storageKey`, `bytes`, `visibility`, `referenceCount`). Ready for future Cloudflare R2 migration without changing public URLs.
7. **bookmarks** — `userId`, `targetType` (`job|resource`), `targetId`. Unique compound `{ userId: 1, targetType: 1, targetId: 1 }`.
8. **reports** — Job issue reports (`reason`, `message`, `contactEmail`, `status`, `resolutionNote`).
9. **analyticsevents** — Minimal sanitized aggregate events (`dayKey`, `eventType`, `source`, `skill`). Raw events auto-expire via TTL after 180 days.
10. **auditlogs** — Actor, action, entity, summary, timestamp.
11. **sitesettings** — Singleton non-secret configuration (`key: 'default'`).
