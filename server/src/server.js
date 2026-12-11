import { connectDatabase } from './config/db.js';
import { validateEnvironment } from './config/env.js';
import { createApp } from './app.js';
import { releaseExpiredReservations } from './jobs/releaseReservations.js';

async function start() {
  try {
    validateEnvironment();
    await connectDatabase();
    const app = createApp();
    const port = Number(process.env.PORT) || 5000;
    app.listen(port, () => console.log(`EVENTORA API listening on http://localhost:${port}`));
    setInterval(() => {
      releaseExpiredReservations().catch((error) => console.error('Reservation cleanup failed:', error));
    }, 60 * 1000);
  } catch (error) {
    console.error('Unable to start EVENTORA API:', error);
    process.exit(1);
  }
}

start();
