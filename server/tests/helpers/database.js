import mongoose from 'mongoose';
import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server';

const TEST_MONGO_VERSION = process.env.MONGOMS_VERSION || '7.0.14';

function testDatabaseName(uri) {
  const parsed = new URL(uri);
  return decodeURIComponent(parsed.pathname.replace(/^\/+/, '')).split('?')[0];
}

export function validateTestMongoUri(uri) {
  if (!uri) throw new Error('MONGODB_URI_TEST is not configured');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Tests cannot run with NODE_ENV=production');
  }
  if (uri === process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI_TEST must not reference the application database');
  }

  let name;
  try {
    name = testDatabaseName(uri);
  } catch {
    throw new Error('MONGODB_URI_TEST is not a valid MongoDB URI');
  }
  if (!name || !/(?:^|[-_])test(?:$|[-_])/i.test(name)) {
    throw new Error('MONGODB_URI_TEST must use a database name containing "test"');
  }
  return uri;
}

export async function startTestDatabase() {
  const configuredUri = process.env.MONGODB_URI_TEST;
  if (configuredUri) {
    const uri = validateTestMongoUri(configuredUri);
    await mongoose.connect(uri);
    return { kind: 'uri', uri, mongo: null };
  }

  const options = {
    binary: { version: TEST_MONGO_VERSION },
    instance: {
      dbName: 'eventora_test',
      storageEngine: 'wiredTiger',
    },
  };
  const mongo = process.env.MONGOMS_REPLICA_SET === 'true'
    ? await MongoMemoryReplSet.create({
      binary: { version: TEST_MONGO_VERSION },
      replSet: { name: 'eventora-test-rs', count: 1, storageEngine: 'wiredTiger' },
    })
    : await MongoMemoryServer.create(options);

  await mongoose.connect(mongo.getUri('eventora_test'));
  return { kind: process.env.MONGOMS_REPLICA_SET === 'true' ? 'replica-set' : 'memory-server', uri: mongo.getUri(), mongo };
}

export async function clearTestDatabase() {
  if (!mongoose.connection.db) throw new Error('Test database is not connected');
  const collections = await mongoose.connection.db.listCollections().toArray();
  await Promise.all(collections.map(({ name }) => mongoose.connection.db.collection(name).deleteMany({})));
}

export async function stopTestDatabase(mongo) {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongo) await mongo.stop();
}
