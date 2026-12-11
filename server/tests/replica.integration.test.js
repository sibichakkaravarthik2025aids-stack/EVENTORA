import mongoose from 'mongoose';
import User from '../src/models/User.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './helpers/database.js';

describe('MongoDB replica-set transactions', () => {
  let mongo;

  beforeAll(async () => {
    if (process.env.MONGOMS_REPLICA_SET !== 'true' && !process.env.MONGODB_URI_TEST) {
      throw new Error('Set MONGOMS_REPLICA_SET=true or MONGODB_URI_TEST to a replica-set test URI');
    }
    process.env.JWT_SECRET = 'replica-test-secret-that-is-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET = 'replica-refresh-secret-that-is-at-least-32-characters';
    const database = await startTestDatabase();
    mongo = database.mongo;
  }, 120000);

  afterAll(async () => {
    await stopTestDatabase(mongo);
  });

  beforeEach(clearTestDatabase);

  test('commits and rolls back an isolated transaction', async () => {
    const session = await mongoose.startSession();
    try {
      await expect(session.withTransaction(async () => {
        await User.create([{
          name: 'Rollback User',
          email: 'rollback@example.test',
          password: 'StrongPass1',
        }], { session });
        throw new Error('force rollback');
      })).rejects.toThrow('force rollback');
      expect(await User.countDocuments()).toBe(0);

      await session.withTransaction(async () => {
        await User.create([{
          name: 'Commit User',
          email: 'commit@example.test',
          password: 'StrongPass1',
        }], { session });
      });
      expect(await User.countDocuments()).toBe(1);
    } finally {
      await session.endSession();
    }
  });
});
