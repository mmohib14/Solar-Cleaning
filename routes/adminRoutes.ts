import { Router } from 'express';
import {
  adminBootstrap,
  adminLogin,
  adminLogout,
  createCallLog,
  deleteLead,
  disable2fa,
  enable2fa,
  exportLeadsCsv,
  forgotPassword,
  getLeadSyncLogs,
  getOverviewStats,
  listCallLogs,
  listLeads,
  listLeadUploads,
  moderateReview,
  renderAdminDashboardPage,
  renderAdminLoginPage,
  renderResetPasswordPage,
  resetPasswordWithToken,
  resolveCallFollowup,
  retryLeadSmart,
  runWorkerManually,
  saveSettings,
  sendCompletedJobReviewRequest,
  serveAdminUpload,
  setup2fa,
  toggleCalculatorPublish,
  updateLead,
  updatePlan,
  updatePricingRule,
  updateService,
} from '../controllers/adminController';
import { requireAdminApi, requireAdminPage } from '../middleware/authMiddleware';
import { verifyCsrfProtection } from '../middleware/csrfMiddleware';
import { authAttemptLimiter } from '../middleware/rateLimitMiddleware';

export const adminPageRouter = Router();
adminPageRouter.get('/login', renderAdminLoginPage);
adminPageRouter.get('/reset-password', renderResetPasswordPage);
adminPageRouter.get('/', requireAdminPage, renderAdminDashboardPage);

export const adminApiRouter = Router();
adminApiRouter.post('/auth/bootstrap', authAttemptLimiter, verifyCsrfProtection, adminBootstrap);
adminApiRouter.post('/auth/login', authAttemptLimiter, verifyCsrfProtection, adminLogin);
adminApiRouter.post('/auth/logout', verifyCsrfProtection, adminLogout);
adminApiRouter.post('/auth/forgot-password', authAttemptLimiter, verifyCsrfProtection, forgotPassword);
adminApiRouter.post('/auth/reset-password', authAttemptLimiter, verifyCsrfProtection, resetPasswordWithToken);

adminApiRouter.use(requireAdminApi);
adminApiRouter.use(verifyCsrfProtection);

adminApiRouter.post('/2fa/setup', setup2fa);
adminApiRouter.post('/2fa/enable', enable2fa);
adminApiRouter.post('/2fa/disable', disable2fa);

adminApiRouter.get('/overview', getOverviewStats);
adminApiRouter.get('/leads', listLeads);
adminApiRouter.get('/leads/export.csv', exportLeadsCsv);
adminApiRouter.patch('/leads/:id', updateLead);
adminApiRouter.delete('/leads/:id', deleteLead);
adminApiRouter.post('/leads/:id/retry-leadsmart', retryLeadSmart);
adminApiRouter.get('/leads/:id/sync-logs', getLeadSyncLogs);
adminApiRouter.get('/leads/:id/uploads', listLeadUploads);
adminApiRouter.get('/uploads/:uploadId', serveAdminUpload);
adminApiRouter.post('/leads/:id/request-review', sendCompletedJobReviewRequest);

adminApiRouter.get('/calls', listCallLogs);
adminApiRouter.post('/calls', createCallLog);
adminApiRouter.patch('/calls/:id/resolve', resolveCallFollowup);

adminApiRouter.put('/services/:id', updateService);
adminApiRouter.put('/pricing/:id', updatePricingRule);
adminApiRouter.post('/pricing/publish', toggleCalculatorPublish);
adminApiRouter.put('/plans/:id', updatePlan);
adminApiRouter.patch('/reviews/:id', moderateReview);
adminApiRouter.put('/settings', saveSettings);
adminApiRouter.post('/jobs/run-once', runWorkerManually);
