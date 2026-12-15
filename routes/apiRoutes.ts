import { Router } from 'express';
import { submitLeadHandler } from '../controllers/leadController';
import { verifyCsrfProtection } from '../middleware/csrfMiddleware';
import { publicLeadLimiter } from '../middleware/rateLimitMiddleware';
import { getActivePlans, getActiveServices, getApprovedReviews, getPricingRules, getPublicSettingsMap } from '../models/contentModel';
import { queryOne } from '../models/database';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await queryOne('SELECT 1 as ok');
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch {
    res.status(500).json({ status: 'error' });
  }
});

router.get('/services', async (_req, res) => {
  res.json({ services: await getActiveServices() });
});

router.get('/pricing', async (_req, res) => {
  const settings = await getPublicSettingsMap();
  if (settings.calculator_published !== '1') {
    res.json({ published: false, pricing: [] });
    return;
  }
  res.json({ published: true, pricing: await getPricingRules() });
});

router.get('/plans', async (_req, res) => {
  res.json({ plans: await getActivePlans() });
});

router.get('/reviews', async (_req, res) => {
  res.json({ reviews: await getApprovedReviews() });
});

router.post('/leads', publicLeadLimiter, verifyCsrfProtection, submitLeadHandler);

export default router;
