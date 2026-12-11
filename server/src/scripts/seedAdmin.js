import { connectDatabase } from '../config/db.js';
import { validateEnvironment } from '../config/env.js';
import User from '../models/User.js';

async function seedAdmin() {
  validateEnvironment();
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required');
  }
  if (process.env.ADMIN_PASSWORD.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters');
  }

  await connectDatabase();
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: 'EVENTORA Admin',
      email,
      password: process.env.ADMIN_PASSWORD,
      role: 'admin',
    });
  } else if (user.role !== 'admin') {
    user.role = 'admin';
    user.isActive = true;
    await user.save();
  }
  console.log(`Admin ready: ${user.email}`);
  process.exit(0);
}

seedAdmin().catch((error) => {
  console.error(error);
  process.exit(1);
});
