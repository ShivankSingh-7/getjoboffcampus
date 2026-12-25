import { describe, expect, it } from 'vitest';
import { buildJobSlug, normalizeTags, slugify } from '../src/services/slug.js';
import { matchResourcesForJob } from '../src/services/resourceMatcher.js';
import { findDuplicatesInList } from '../src/services/duplicateDetector.js';

describe('slug, resource matcher, and duplicate detector', () => {
  it('generates readable collision-resistant job slugs', () => {
    const s1 = buildJobSlug('Microsoft', 'Software Engineer', 2026);
    const s2 = buildJobSlug('Microsoft', 'Software Engineer', 2026);
    expect(s1).toMatch(/^microsoft-software-engineer-2026-[a-z0-9]{6}$/);
    expect(s1).not.toBe(s2);
    expect(slugify('C++ & C# Developer')).toBe('c-plus-plus-and-c-sharp-developer');
  });

  it('deduplicates and normalizes tags', () => {
    expect(normalizeTags([' SQL ', 'sql', 'React', 'Node.js'])).toEqual([
      'sql',
      'react',
      'node.js',
    ]);
  });

  it('matches published resources by skill overlap, respects pins & exclusions, hides drafts', () => {
    const resources = [
      { id: 'r1', tags: ['sql', 'excel'], category: 'cheat-sheets', editorialState: 'PUBLISHED' as const },
      { id: 'r2', tags: ['sql', 'python', 'dsa'], category: 'interview-prep', editorialState: 'PUBLISHED' as const },
      { id: 'r3', tags: ['sql', 'python', 'dsa'], category: 'notes', editorialState: 'DRAFT' as const },
      { id: 'r4', tags: ['marketing'], category: 'roadmaps', editorialState: 'PUBLISHED' as const },
      { id: 'r5', tags: ['java'], category: 'notes', editorialState: 'PUBLISHED' as const },
    ];

    const matched = matchResourcesForJob({
      jobSkills: ['SQL', 'Python', 'DSA'],
      jobCategory: 'software',
      resources,
      pinnedResourceIds: ['r4'],
      excludedResourceIds: ['r1'],
    });

    const ids = matched.map((m) => m.resource.id);
    expect(ids).toEqual(['r4', 'r2']);
    expect(matched[0].isManualPin).toBe(true);
    expect(matched[1].matchedSkills).toEqual(['sql', 'python', 'dsa']);
  });

  it('detects duplicates via externalRef, canonical applyUrl, or company+title', () => {
    const existing = [
      {
        id: 'j1',
        slug: 'acme-sde-123456',
        title: 'Software Engineer',
        companyId: 'c1',
        externalRef: 'REQ-42',
        applyUrl: 'https://careers.acme.com/jobs/42?utm_source=ig',
        editorialState: 'PUBLISHED',
      },
    ];

    expect(
      findDuplicatesInList(
        { companyId: 'c1', title: 'SDE Different Title', externalRef: 'req-42' },
        existing
      )[0]?.reason
    ).toBe('EXTERNAL_REF');

    expect(
      findDuplicatesInList(
        { companyId: 'c2', title: 'Other', applyUrl: 'https://careers.acme.com/jobs/42/' },
        existing
      )[0]?.reason
    ).toBe('APPLY_URL');

    expect(
      findDuplicatesInList(
        { companyId: 'c1', title: '  software   engineer  ' },
        existing
      )[0]?.reason
    ).toBe('COMPANY_AND_TITLE');

    expect(
      findDuplicatesInList(
        { companyId: 'c1', title: 'Software Engineer', excludeJobId: 'j1' },
        existing
      )
    ).toHaveLength(0);
  });
});
