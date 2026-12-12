import nodemailer from 'nodemailer';
import EmailDelivery from '../models/EmailDelivery.js';
import { renderEmailTemplate } from './emailTemplates.js';

function getTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function validRecipient(to) {
  return typeof to === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to);
}

export async function sendEmail({ to, template, data, dedupeKey }) {
  if (!dedupeKey) throw new Error('Email dedupeKey is required');
  if (!validRecipient(to)) throw new Error('A valid email recipient is required');
  const rendered = renderEmailTemplate(template, data);
  let delivery;
  try {
    delivery = await EmailDelivery.create({
      dedupeKey,
      to,
      subject: rendered.subject,
      template,
    });
  } catch (error) {
    if (error.code === 11000) return { sent: false, reason: 'Duplicate email suppressed' };
    throw error;
  }

  const transport = getTransport();
  if (!transport) {
    delivery.status = 'failed';
    delivery.lastError = 'SMTP is not configured';
    await delivery.save();
    return { sent: false, reason: 'SMTP is not configured' };
  }
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    delivery.attempts = attempt;
    try {
      await transport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
      });
      delivery.status = 'sent';
      await delivery.save();
      return { sent: true };
    } catch (error) {
      delivery.lastError = error.message;
      await delivery.save();
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
    }
  }
  delivery.status = 'failed';
  await delivery.save();
  console.error(`Email delivery failed for ${dedupeKey}`);
  return { sent: false, reason: 'Email delivery failed after retries' };
}
