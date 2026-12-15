import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { submitLeadHandler } from '../controllers/leadController';
import { runWorkerTick } from '../jobs/worker';
import { verifyCsrfProtection } from '../middleware/csrfMiddleware';
import { publicLeadLimiter } from '../middleware/rateLimitMiddleware';
import { getActivePlans, getActiveServices, getApprovedReviews, getPricingRules, getPublicSettingsMap } from '../models/contentModel';
import { queryOne } from '../models/database';

const router = Router();

router.get('/cron/worker', async (req, res) => {
  const expectedSecret = (process.env.CRON_SECRET || '').trim();
  if (!expectedSecret) {
    res.status(503).json({ error: 'Scheduled worker is not configured.' });
    return;
  }
  if (expectedSecret.length < 32) {
    res.status(503).json({ error: 'CRON_SECRET must contain at least 32 characters.' });
    return;
  }

  const authorization = req.get('authorization') || '';
  const providedSecret = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const expected = Buffer.from(expectedSecret);
  const provided = Buffer.from(providedSecret);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    res.status(401).json({ error: 'Unauthorized.' });
    return;
  }

  try {
    const result = await runWorkerTick(10);
    res.json({ status: 'ok', ...result });
  } catch (err) {
    console.error('[Cron] Worker tick failed:', err);
    res.status(500).json({ error: 'Scheduled worker execution failed.' });
  }
});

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
