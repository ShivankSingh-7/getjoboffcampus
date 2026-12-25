import { Router } from 'express';
import {
  createCompany,
  deleteCompany,
  listCompanies,
  updateCompany,
} from '../controllers/adminCompanyController.js';
import {
  checkJobDuplicates,
  createJob,
  expireJob,
  getAdminJob,
  listAdminJobs,
  publishJob,
  reopenJob,
  scheduleJob,
  suggestResourcesForDraft,
  updateJob,
  withdrawJob,
} from '../controllers/adminJobController.js';
import {
  createResource,
  getAdminResource,
  listAdminResources,
  publishResource,
  scheduleResource,
  unpublishResource,
  updateResource,
} from '../controllers/adminResourceController.js';
import { deleteAsset, uploadAsset } from '../controllers/adminAssetController.js';
import {
  getAdminSettings,
  getAnalyticsSummary,
  getDashboardStats,
  listAuditLogs,
  listReports,
  updateAdminSettings,
  updateReport,
} from '../controllers/adminOpsController.js';
import { requireAdmin } from '../middleware/auth.js';
import { memoryUpload } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  companySchema,
  jobDraftSchema,
  reportUpdateSchema,
  resourceDraftSchema,
  settingsUpdateSchema,
} from '../validation/schemas.js';

export const adminRouter = Router();

// Every admin route requires authenticated ADMIN or OWNER role
adminRouter.use(...requireAdmin);

// Dashboard
adminRouter.get('/dashboard', getDashboardStats);

// Companies
adminRouter.get('/companies', listCompanies);
adminRouter.post('/companies', validateBody(companySchema), createCompany);
adminRouter.put('/companies/:id', validateBody(companySchema), updateCompany);
adminRouter.delete('/companies/:id', deleteCompany);

// Jobs
adminRouter.get('/jobs', listAdminJobs);
adminRouter.post('/jobs/check-duplicates', checkJobDuplicates);
adminRouter.post('/jobs/suggest-resources', suggestResourcesForDraft);
adminRouter.get('/jobs/:id', getAdminJob);
adminRouter.post('/jobs', validateBody(jobDraftSchema), createJob);
adminRouter.put('/jobs/:id', validateBody(jobDraftSchema), updateJob);
adminRouter.post('/jobs/:id/publish', publishJob);
adminRouter.post('/jobs/:id/schedule', scheduleJob);
adminRouter.post('/jobs/:id/expire', expireJob);
adminRouter.post('/jobs/:id/reopen', reopenJob);
adminRouter.post('/jobs/:id/withdraw', withdrawJob);

// Study resources
adminRouter.get('/resources', listAdminResources);
adminRouter.get('/resources/:id', getAdminResource);
adminRouter.post('/resources', validateBody(resourceDraftSchema), createResource);
adminRouter.put('/resources/:id', validateBody(resourceDraftSchema), updateResource);
adminRouter.post('/resources/:id/publish', publishResource);
adminRouter.post('/resources/:id/unpublish', unpublishResource);
adminRouter.post('/resources/:id/schedule', scheduleResource);

// Media assets
adminRouter.post('/assets/upload', uploadLimiter, memoryUpload.single('file'), uploadAsset);
adminRouter.delete('/assets/:id', deleteAsset);

// Reports, Analytics, Settings, Audit
adminRouter.get('/reports', listReports);
adminRouter.patch('/reports/:id', validateBody(reportUpdateSchema), updateReport);
adminRouter.get('/analytics', getAnalyticsSummary);
adminRouter.get('/settings', getAdminSettings);
adminRouter.put('/settings', validateBody(settingsUpdateSchema), updateAdminSettings);
adminRouter.get('/audit-logs', listAuditLogs);
