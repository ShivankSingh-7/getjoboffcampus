import type { MetadataRoute } from 'next';
import { DEFAULT_SITE_URL, RESOURCE_CATEGORIES } from '@/lib/constants';
import { serverApiGet } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = [
    '',
    '/jobs',
    '/jobs/freshers',
    '/jobs/experienced',
    '/jobs/internships',
    '/resources',
    ...RESOURCE_CATEGORIES.map((c) => `/resources/${c.slug}`),
    '/about',
    '/contact',
    '/report-job',
    '/privacy',
    '/terms',
    '/disclaimer',
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${DEFAULT_SITE_URL}${p}`,
    changeFrequency: p === '' || p.startsWith('/jobs') ? 'daily' : 'weekly',
    priority: p === '' ? 1 : p.startsWith('/jobs') ? 0.9 : 0.7,
  }));

  const dynamicRes = await serverApiGet<{
    jobs: Array<{ slug: string; lastModified: string }>;
    resources: Array<{ slug: string; lastModified: string }>;
  }>('/public/sitemap', { revalidate: 300 });

  if (dynamicRes.ok && dynamicRes.data) {
    for (const j of dynamicRes.data.jobs) {
      entries.push({
        url: `${DEFAULT_SITE_URL}/jobs/${j.slug}`,
        lastModified: j.lastModified ? new Date(j.lastModified) : new Date(),
        changeFrequency: 'daily',
        priority: 0.9,
      });
    }
    for (const r of dynamicRes.data.resources) {
      entries.push({
        url: `${DEFAULT_SITE_URL}/resources/${r.slug}`,
        lastModified: r.lastModified ? new Date(r.lastModified) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  return entries;
}
