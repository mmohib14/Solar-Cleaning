import 'dotenv/config';
import path from 'path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { attachCsrfToken } from './middleware/csrfMiddleware';
import { handleServerError, renderNotFoundPage } from './middleware/errorMiddleware';
import { initDatabase } from './models/database';
import { seedDatabase } from './models/seedData';
import { adminApiRouter, adminPageRouter } from './routes/adminRoutes';
import apiRouter from './routes/apiRoutes';
import pageRouter from './routes/pageRoutes';
import seoRouter from './routes/seoRoutes';

export async function createApp() {
  if (process.env.VERCEL === '1') {
    const required = ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_DATABASE', 'SESSION_SECRET'];
    const missing = required.filter((key) => !(process.env[key] || '').trim());
    if (missing.length > 0) {
      throw new Error(`Missing required Vercel environment variables: ${missing.join(', ')}`);
    }
    if ((process.env.SESSION_SECRET || '').trim().length < 32) {
      throw new Error('SESSION_SECRET must contain at least 32 characters on Vercel.');
    }
  }

  const dialect = await initDatabase();
  await seedDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.resolve(process.cwd(), 'views'));

  app.use(compression());
  app.use(
    helmet({
      frameguard: false, // Allows preview embedding while keeping nosniff/referrer/HSTS
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // Enforce canonical non-www redirect in production
  if (process.env.NODE_ENV === 'production') {
    app.use((req, res, next) => {
      const host = req.get('host') || '';
      if (host.startsWith('www.')) {
        return res.redirect(301, `https://${host.slice(4)}${req.originalUrl}`);
      }
      next();
    });
  }

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Self-hosted fonts, WebP imagery, CSS & vanilla ES modules under single domain
  app.use(
    express.static(path.resolve(process.cwd(), 'public'), {
      maxAge: process.env.NODE_ENV === 'production' ? '7d' : '0',
      etag: true,
    })
  );

  // SEO & robots routes
  app.use('/', seoRouter);

  // Attach signed CSRF token cookie + res.locals.csrfToken to HTML & API responses
  app.use(attachCsrfToken);

  // Public REST API
  app.use('/api', apiRouter);

  // Admin portal (noindex) & protected Admin REST API
  app.use('/admin', (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  app.use('/api/admin', adminApiRouter);
  app.use('/admin', adminPageRouter);

  // Server-rendered EJS public pages
  app.use('/', pageRouter);

  // Custom 404 & 500 pages
  app.use(renderNotFoundPage);
  app.use(handleServerError);

  return { app, dialect };
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  process.argv[1].endsWith('server.ts');

if (isDirectExecution) {
  createApp()
    .then(({ app, dialect }) => {
      const port = Number(process.env.PORT || 3000);
      app.listen(port, '0.0.0.0', () => {
        console.log(`McLean Solar Wash SSR + API server listening on http://localhost:${port} (${dialect})`);
      });
    })
    .catch((err) => {
      console.error('Fatal server startup error:', err);
      process.exit(1);
    });
}
