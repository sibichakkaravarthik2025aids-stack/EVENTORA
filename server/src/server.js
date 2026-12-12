import { connectDatabase } from './config/db.js';
import { validateEnvironment } from './config/env.js';
import { createApp } from './app.js';
import { releaseExpiredReservations } from './jobs/releaseReservations.js';
import * as Sentry from '@sentry/node';
import mongoose from 'mongoose';
import dns from "dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  });
}

async function start() {
  try {
    validateEnvironment();
    await connectDatabase();
    const app = createApp();
    const port = Number(process.env.PORT) || 5000;
    const server = app.listen(port, () => console.log(`EVENTORA API listening on port ${port}`));
    const cleanupTimer = setInterval(() => {
      releaseExpiredReservations().catch((error) => console.error('Reservation cleanup failed:', error));
    }, 60 * 1000);
    const shutdown = async (signal) => {
      clearInterval(cleanupTimer);
      server.close(async () => {
        await mongoose.disconnect();
        console.log(`EVENTORA API stopped after ${signal}`);
        process.exit(0);
      });
    };
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Unable to start EVENTORA API:', error);
    process.exit(1);
  }
}

start();
