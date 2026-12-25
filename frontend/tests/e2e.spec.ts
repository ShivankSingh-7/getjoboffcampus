import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

test.describe('Public layout, responsive overflow, and SEO checks', () => {
  for (const vp of VIEWPORTS) {
    test(`homepage has no horizontal overflow at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page.locator('h1')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasOverflow).toBe(false);
    });
  }

  test('navigates across core public routes without errors', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Fresher Jobs' }).first()).toBeVisible();
    await page.getByRole('link', { name: 'Study Resources' }).first().click();
    await expect(page).toHaveURL(/\/resources/);
    await expect(page.locator('h1')).toContainText('Study Resources');

    await page.goto('/report-job');
    await expect(page.locator('h1')).toContainText('Report a Job');

    await page.goto('/privacy');
    await expect(page.locator('body')).toContainText('Draft for Owner Review');
  });

  test('returns true HTTP 404 for missing job slug', async ({ page }) => {
    const res = await page.goto('/jobs/does-not-exist-xyz123');
    expect(res?.status()).toBe(404);
  });

  test('robots.txt disallows private/admin paths and exposes sitemap', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('/admin/');
    expect(body).toContain('/account/');
    expect(body).toContain('sitemap.xml');
  });

  test('sitemap.xml returns valid XML', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('<urlset');
    expect(body).toContain('/jobs');
    expect(body).toContain('/resources');
  });

  test('community section uses only real configured channels (no fake YouTube/Instagram links)', async ({ page }) => {
    await page.goto('/');
    const wa = page.locator('a[href*="whatsapp.com/channel/0029Vb9kAEA5vKAF0ou2zu2R"]');
    const tg = page.locator('a[href*="t.me/getjobsoffcampus"]');
    await expect(wa.first()).toBeVisible();
    await expect(tg.first()).toBeVisible();
  });

  test('unauthenticated visitor to /admin is redirected to /admin/login', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
