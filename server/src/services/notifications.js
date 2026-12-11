import Notification from '../models/Notification.js';

export async function createNotification({ recipient, type, title, message, link, dedupeKey }) {
  try {
    return await Notification.create({ recipient, type, title, message, link, dedupeKey });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}
