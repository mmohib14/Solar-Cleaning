import { Router } from 'express';
import {
  renderAboutPage,
  renderBlogIndexPage,
  renderBlogPostPage,
  renderContactPage,
  renderFaqPage,
  renderGalleryPage,
  renderHomePage,
  renderLegalPage,
  renderMaintenancePlansPage,
  renderNeighborhoodPage,
  renderPricingPage,
  renderServiceAreasPage,
  renderServicePage,
} from '../controllers/pageController';

const router = Router();

router.get('/', renderHomePage);
router.get('/residential-cleaning', (req, res) => renderServicePage('residential-cleaning', req, res));
router.get('/commercial-cleaning', (req, res) => renderServicePage('commercial-cleaning', req, res));
router.get('/critter-guards', (req, res) => renderServicePage('critter-guards', req, res));
router.get('/gutter-cleaning', (req, res) => renderServicePage('gutter-cleaning', req, res));
router.get('/window-washing', (req, res) => renderServicePage('window-washing', req, res));
router.get('/pricing', renderPricingPage);
router.get('/maintenance-plans', renderMaintenancePlansPage);
router.get('/faq', renderFaqPage);
router.get('/contact', renderContactPage);
router.get('/about', renderAboutPage);
router.get('/gallery', renderGalleryPage);
router.get('/service-areas', renderServiceAreasPage);
router.get('/service-areas/:slug', renderNeighborhoodPage);
router.get('/blog', renderBlogIndexPage);
router.get('/blog/:slug', renderBlogPostPage);
router.get('/privacy-policy', (req, res) => renderLegalPage('privacy', req, res));
router.get('/terms', (req, res) => renderLegalPage('terms', req, res));

export default router;
