import { Router } from 'express';
import { siteConfig } from '../config/siteConfig';
import { renderRobotsTxt, renderSitemap } from '../controllers/seoController';

const router = Router();

router.get('/sitemap.xml', renderSitemap);
router.get('/robots.txt', renderRobotsTxt);

for (const [fromPath, toPath] of Object.entries(siteConfig.redirects301)) {
  router.get(fromPath, (_req, res) => {
    res.redirect(301, toPath);
  });
}

export default router;
