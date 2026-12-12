import { jest } from '@jest/globals';

const createTransport = jest.fn();
const emailCreate = jest.fn();
const uploadStream = jest.fn();
const destroy = jest.fn();

jest.unstable_mockModule('nodemailer', () => ({ default: { createTransport } }));
jest.unstable_mockModule('../src/models/EmailDelivery.js', () => ({
  default: { create: emailCreate },
}));
jest.unstable_mockModule('cloudinary', () => ({
  v2: { config: jest.fn(), uploader: { upload_stream: uploadStream, destroy } },
}));

const { sendEmail } = await import('../src/services/email.js');
const { uploadImage, deleteImage } = await import('../src/services/cloudinary.js');

function deliveryRecord() {
  return {
    status: 'pending',
    attempts: 0,
    save: jest.fn().mockResolvedValue(undefined),
  };
}

describe('external service adapters', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    emailCreate.mockResolvedValue(deliveryRecord());
  });

  test('validates email recipients before creating a delivery record', async () => {
    await expect(sendEmail({
      to: 'not-an-email',
      template: 'welcome',
      data: { name: 'Test' },
      dedupeKey: 'invalid-recipient',
    })).rejects.toThrow('valid email recipient');
    expect(emailCreate).not.toHaveBeenCalled();
  });

  test('sends email through a configured SMTP transport', async () => {
    process.env.SMTP_HOST = 'smtp.example.test';
    process.env.SMTP_USER = 'user@example.test';
    process.env.SMTP_PASS = 'password';
    const delivery = deliveryRecord();
    emailCreate.mockResolvedValue(delivery);
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'message-1' });
    createTransport.mockReturnValue({ sendMail });

    await expect(sendEmail({
      to: 'recipient@example.test',
      template: 'welcome',
      data: { name: 'Test' },
      dedupeKey: 'smtp-success',
    })).resolves.toEqual({ sent: true });

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: 'smtp.example.test' }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'recipient@example.test' }));
    expect(delivery.status).toBe('sent');
  });

  test('uploads and deletes media through configured Cloudinary', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'cloud';
    process.env.CLOUDINARY_API_KEY = 'key';
    process.env.CLOUDINARY_API_SECRET = 'secret';
    uploadStream.mockImplementation((_options, callback) => {
      callback(null, { secure_url: 'https://cdn.example.test/image.webp', public_id: 'eventora/test-1' });
      return { end: jest.fn() };
    });

    await expect(uploadImage(Buffer.from('image'), 'eventora/test'))
      .resolves.toEqual({ secure_url: 'https://cdn.example.test/image.webp', public_id: 'eventora/test-1' });
    await expect(deleteImage('eventora/test-1')).resolves.toBeUndefined();
    expect(uploadStream).toHaveBeenCalled();
    expect(destroy).toHaveBeenCalledWith('eventora/test-1', { resource_type: 'image', invalidate: true });
  });
});
