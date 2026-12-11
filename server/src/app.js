import cors from 'cors';
import crypto from 'crypto';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import organizerRoutes from './routes/organizerRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { validateOrigin } from './middleware/csrf.js';
import { rejectMongoOperators } from './middleware/sanitizeRequest.js';
import { AppError } from './utils/AppError.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) {
    app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : process.env.TRUST_PROXY);
  }
  app.use(helmet());
  const allowedOrigins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new AppError('Request origin is not allowed', 403));
    },
    credentials: true,
  }));
  app.use(cookieParser());
  app.use(validateOrigin);
  app.use((req, _res, next) => {
    req.correlationId = req.get('X-Correlation-ID') || crypto.randomUUID();
    next();
  });
  app.use((req, res, next) => {
    res.setHeader('X-Correlation-ID', req.correlationId);
    next();
  });
  app.use('/api/payments', paymentRoutes);
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan((tokens, req, res) => JSON.stringify({
    level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
    correlationId: req.correlationId,
    method: tokens.method(req, res),
    path: req.path,
    status: Number(tokens.status(req, res)),
    durationMs: Number(tokens['response-time'](req, res)),
  })));
  app.use(rejectMongoOperators);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/ready', (_req, res) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        status: 'not_ready',
        error: { message: 'Database is unavailable' },
      });
    }
    return res.json({ status: 'ready', database: 'connected' });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/wishlist', wishlistRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/organizers', organizerRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/audit-logs', auditRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
