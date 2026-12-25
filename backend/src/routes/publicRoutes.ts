import { Router } from 'express';
import {
  getJobBySlug,
  getJobRelated,
  getJobResources,
  listJobs,
  redirectToApply,
} from '../controllers/publicJobController.js';
import {
  downloadResourcePdf,
  getResourceBySlug,
  listResources,
} from '../controllers/publicResourceController.js';
import {
  getCategories,
  getPublicLegalPage,
  getPublicSettings,
  getSitemapData,
  globalSearch,
  healthCheck,
  submitReport,
  trackEvent,
} from '../controllers/publicMetaController.js';
import { serveDemoAsset } from '../controllers/adminAssetController.js';
import { optionalAuth } from '../middleware/auth.js';
import { analyticsLimiter, reportLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { analyticsEventSchema, reportCreateSchema } from '../validation/schemas.js';

export const publicRouter = Router();

publicRouter.get('/health', healthCheck);
publicRouter.get('/public/settings', getPublicSettings);
publicRouter.get('/public/legal/:slug', getPublicLegalPage);
publicRouter.get('/public/sitemap', getSitemapData);
publicRouter.get('/categories', getCategories);
publicRouter.get('/search', globalSearch);

// Jobs
publicRouter.get('/jobs', listJobs);
publicRouter.get('/jobs/:slug/apply', redirectToApply);
publicRouter.get('/jobs/:slug/related', getJobRelated);
publicRouter.get('/jobs/:slug/resources', getJobResources);
publicRouter.get('/jobs/:slug', getJobBySlug);

// Study resources
publicRouter.get('/resources', listResources);
publicRouter.get('/resources/:slug/download', downloadResourcePdf);
publicRouter.get('/resources/:slug', getResourceBySlug);

// Reports & minimal aggregate analytics
publicRouter.post('/reports', reportLimiter, validateBody(reportCreateSchema), submitReport);
publicRouter.post('/analytics/events', analyticsLimiter, validateBody(analyticsEventSchema), trackEvent);

// Non-production local demo asset delivery (checks private visibility for drafts)
publicRouter.get('/assets/demo/:key(*)', optionalAuth, serveDemoAsset);
