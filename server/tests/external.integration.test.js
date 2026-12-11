import { startTestDatabase, stopTestDatabase } from './helpers/database.js';
import { createPaymentOrder } from '../src/services/razorpay.js';
import { deleteImage, uploadImage } from '../src/services/cloudinary.js';
import { sendEmail } from '../src/services/email.js';

function requireExternalEnvironment() {
  if (process.env.EVENTORA_EXTERNAL_TESTS !== 'true') {
    throw new Error('Set EVENTORA_EXTERNAL_TESTS=true to run explicitly configured external tests');
  }
  const required = [
    'MONGODB_URI_TEST',
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
    'SMTP_HOST',
    'SMTP_USER',
    'SMTP_PASS',
    'SMTP_TEST_TO',
  ];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Missing external test variables: ${missing.join(', ')}`);
  if (!process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
    throw new Error('External tests require Razorpay test-mode credentials');
  }
}

describe('explicit external service integration', () => {
  let mongo;

  beforeAll(async () => {
    requireExternalEnvironment();
    process.env.JWT_SECRET = 'external-test-secret-that-is-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET = 'external-refresh-test-secret-that-is-at-least-32';
    const database = await startTestDatabase();
    mongo = database.mongo;
  }, 120000);

  afterAll(async () => {
    await stopTestDatabase(mongo);
  });

  test('creates a Razorpay test-mode order', async () => {
    const order = await createPaymentOrder({ amount: 1, receipt: `external-test-${Date.now()}` });
    expect(order.id).toMatch(/^order_/);
    expect(order.amount).toBe(100);
  });

  test('uploads and deletes a Cloudinary test image', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );
    const uploaded = await uploadImage(png, `eventora-test-${process.pid}`);
    expect(uploaded.secure_url).toMatch(/^https:/);
    await deleteImage(uploaded.public_id);
  });

  test('delivers one email to the explicitly configured test recipient', async () => {
    const result = await sendEmail({
      to: process.env.SMTP_TEST_TO,
      template: 'welcome',
      data: { name: 'EVENTORA External Test' },
      dedupeKey: `external-email-${process.pid}-${Date.now()}`,
    });
    expect(result.sent).toBe(true);
  });
});
