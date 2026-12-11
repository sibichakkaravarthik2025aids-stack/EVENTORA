import { validateTestMongoUri } from './helpers/database.js';

describe('test database configuration', () => {
  const previousUri = process.env.MONGODB_URI;

  afterEach(() => {
    process.env.MONGODB_URI = previousUri;
    process.env.NODE_ENV = 'test';
  });

  test('accepts a dedicated test database URI', () => {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventora';
    expect(validateTestMongoUri('mongodb://127.0.0.1:27017/eventora_test'))
      .toBe('mongodb://127.0.0.1:27017/eventora_test');
  });

  test('rejects application and production database URIs', () => {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventora';
    expect(() => validateTestMongoUri(process.env.MONGODB_URI))
      .toThrow('must not reference');
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/application';
    expect(() => validateTestMongoUri('mongodb://127.0.0.1:27017/eventora'))
      .toThrow('containing "test"');
  });

  test('rejects test execution in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => validateTestMongoUri('mongodb://127.0.0.1:27017/eventora_test'))
      .toThrow('NODE_ENV=production');
  });
});
