import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import Reservation from '../models/Reservation.js';

export async function releaseExpiredReservations() {
  const expired = await Reservation.find({
    status: 'active',
    expiresAt: { $lte: new Date() },
  }).limit(100);

  for (const reservation of expired) {
    const released = await Reservation.findOneAndUpdate(
      { _id: reservation._id, status: 'active' },
      { status: 'released' },
    );
    if (!released) continue;

    await Event.updateOne(
      { _id: reservation.event },
      { $inc: { 'ticketTiers.$[tier].sold': -reservation.quantity } },
      { arrayFilters: [{ 'tier._id': reservation.tierId }] },
    );
    await Booking.updateOne(
      { _id: reservation.booking, status: { $in: ['pending', 'payment_pending'] } },
      { status: 'expired' },
    );
  }

  return expired.length;
}
