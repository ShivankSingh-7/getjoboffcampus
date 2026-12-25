import { Router } from 'express';
import {
  createCompany,
  deleteCompany,
  listCompanies,
  updateCompany,
} from '../controllers/adminCompanyController.js';
import {
  cancelScheduleJob,
  checkJobDuplicates,
  createJob,
  deleteJob,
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
  cancelScheduleResource,
  createResource,
  deleteResource,
  getAdminResource,
  listAdminResources,
  publishResource,
  restoreResource,
  scheduleResource,
  unpublishResource,
  updateResource,
} from '../controllers/adminResourceController.js';
import {
  confirmDirectUpload,
  deleteAsset,
  listAssets,
  signDirectUpload,
  uploadAsset,
} from '../controllers/adminAssetController.js';
import {
  getAdminSettings,
  getAdsConfig,
  getAnalyticsSummary,
  getDashboardStats,
  listReports,
  updateAdminSettings,
  updateAdsConfig,
  updateReport,
} from '../controllers/adminOpsController.js';
import {
  createTeamAdmin,
  exportPlatformData,
  listLegalPages,
  listOwnerAuditLogs,
  listRegisteredUsers,
  listTeamMembers,
  removeRegisteredUser,
  removeTeamAdmin,
  revokeTeamAdminSessions,
  revokeUserSessions,
  setTeamAdminSuspension,
  setUserSuspension,
  updateLegalPage,
  updateTeamAdmin,
} from '../controllers/ownerController.js';
import { requireAdmin, requirePermission, requireRole } from '../middleware/auth.js';
import { memoryUpload } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  adsConfigUpdateSchema,
  companySchema,
  createAdminSchema,
  jobDraftSchema,
  legalPageUpdateSchema,
  reportUpdateSchema,
  resourceDraftSchema,
  settingsUpdateSchema,
  suspendAccountSchema,
  updateAdminSchema,
} from '../validation/schemas.js';

export const adminRouter = Router();

// Every admin route requires an active authenticated ADMIN or OWNER session (live DB check)
adminRouter.use(...requireAdmin);

const onlyOwner = requireRole('OWNER');

// Dashboard (activity logs inside dashboard are filtered to OWNER only)
adminRouter.get('/dashboard', getDashboardStats);

// Companies
adminRouter.get('/companies', requirePermission('companies.manage'), listCompanies);
adminRouter.post('/companies', requirePermission('companies.manage'), validateBody(companySchema), createCompany);
adminRouter.put('/companies/:id', requirePermission('companies.manage'), validateBody(companySchema), updateCompany);
adminRouter.delete('/companies/:id', requirePermission('companies.manage'), deleteCompany);

// Jobs
adminRouter.get('/jobs', requirePermission('jobs.manage'), listAdminJobs);
adminRouter.post('/jobs/check-duplicates', requirePermission('jobs.manage'), checkJobDuplicates);
adminRouter.post('/jobs/suggest-resources', requirePermission('jobs.manage'), suggestResourcesForDraft);
adminRouter.get('/jobs/:id', requirePermission('jobs.manage'), getAdminJob);
adminRouter.post('/jobs', requirePermission('jobs.manage'), validateBody(jobDraftSchema), createJob);
adminRouter.put('/jobs/:id', requirePermission('jobs.manage'), validateBody(jobDraftSchema), updateJob);
adminRouter.post('/jobs/:id/publish', requirePermission('jobs.manage'), publishJob);
adminRouter.post('/jobs/:id/schedule', requirePermission('jobs.manage'), scheduleJob);
adminRouter.post('/jobs/:id/cancel-schedule', requirePermission('jobs.manage'), cancelScheduleJob);
adminRouter.post('/jobs/:id/expire', requirePermission('jobs.manage'), expireJob);
adminRouter.post('/jobs/:id/reopen', requirePermission('jobs.manage'), reopenJob);
adminRouter.post('/jobs/:id/withdraw', requirePermission('jobs.manage'), withdrawJob);
adminRouter.delete('/jobs/:id', requirePermission('jobs.delete'), deleteJob);

// Study resources
adminRouter.get('/resources', requirePermission('resources.manage'), listAdminResources);
adminRouter.get('/resources/:id', requirePermission('resources.manage'), getAdminResource);
adminRouter.post('/resources', requirePermission('resources.manage'), validateBody(resourceDraftSchema), createResource);
adminRouter.put('/resources/:id', requirePermission('resources.manage'), validateBody(resourceDraftSchema), updateResource);
adminRouter.post('/resources/:id/publish', requirePermission('resources.manage'), publishResource);
adminRouter.post('/resources/:id/unpublish', requirePermission('resources.manage'), unpublishResource);
adminRouter.post('/resources/:id/restore', requirePermission('resources.manage'), restoreResource);
adminRouter.post('/resources/:id/schedule', requirePermission('resources.manage'), scheduleResource);
adminRouter.post('/resources/:id/cancel-schedule', requirePermission('resources.manage'), cancelScheduleResource);
adminRouter.delete('/resources/:id', requirePermission('resources.delete'), deleteResource);

// Media assets (signed direct-to-Cloudinary upload bypasses Vercel 4.5 MB limit for 10 MB PDFs)
adminRouter.get('/assets', requirePermission('media.manage'), listAssets);
adminRouter.post('/assets/sign-upload', requirePermission('media.manage'), uploadLimiter, signDirectUpload);
adminRouter.post('/assets/confirm-upload', requirePermission('media.manage'), uploadLimiter, confirmDirectUpload);
adminRouter.post('/assets/upload', requirePermission('media.manage'), uploadLimiter, memoryUpload.single('file'), uploadAsset);
adminRouter.delete('/assets/:id', requirePermission('media.manage'), deleteAsset);

// Reports
adminRouter.get('/reports', requirePermission('reports.manage'), listReports);
adminRouter.patch('/reports/:id', requirePermission('reports.manage'), validateBody(reportUpdateSchema), updateReport);

// Analytics (daily / weekly / monthly)
adminRouter.get('/analytics', requirePermission('analytics.view'), getAnalyticsSummary);

// Advertisements / AdSense configuration (ADMIN with ads.manage or OWNER)
adminRouter.get('/ads', requirePermission('ads.manage'), getAdsConfig);
adminRouter.put('/ads', requirePermission('ads.manage'), validateBody(adsConfigUpdateSchema), updateAdsConfig);

// ---------------- OWNER-EXCLUSIVE ROUTES (HTTP 403 for ADMIN & USER) ----------------

// Website-wide settings, branding, and social/promotional links
adminRouter.get('/settings', onlyOwner, getAdminSettings);
adminRouter.put('/settings', onlyOwner, validateBody(settingsUpdateSchema), updateAdminSettings);

// Sensitive security & complete administrative audit logs
adminRouter.get('/audit-logs', onlyOwner, listOwnerAuditLogs);

// Team Management
adminRouter.get('/owner/team', onlyOwner, listTeamMembers);
adminRouter.post('/owner/team', onlyOwner, validateBody(createAdminSchema), createTeamAdmin);
adminRouter.put('/owner/team/:id', onlyOwner, validateBody(updateAdminSchema), updateTeamAdmin);
adminRouter.patch('/owner/team/:id/suspend', onlyOwner, validateBody(suspendAccountSchema), setTeamAdminSuspension);
adminRouter.post('/owner/team/:id/revoke-sessions', onlyOwner, revokeTeamAdminSessions);
adminRouter.delete('/owner/team/:id', onlyOwner, removeTeamAdmin);

// Registered User Management
adminRouter.get('/owner/users', onlyOwner, listRegisteredUsers);
adminRouter.patch('/owner/users/:id/suspend', onlyOwner, validateBody(suspendAccountSchema), setUserSuspension);
adminRouter.post('/owner/users/:id/revoke-sessions', onlyOwner, revokeUserSessions);
adminRouter.delete('/owner/users/:id', onlyOwner, removeRegisteredUser);

// Legal Pages Management
adminRouter.get('/owner/legal', onlyOwner, listLegalPages);
adminRouter.put('/owner/legal/:slug', onlyOwner, validateBody(legalPageUpdateSchema), updateLegalPage);

// Full Platform Data Export
adminRouter.get('/owner/export', onlyOwner, exportPlatformData);
