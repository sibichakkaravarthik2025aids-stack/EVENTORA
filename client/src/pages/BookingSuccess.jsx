import { CheckCircle } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export default function BookingSuccess() {
  const booking = useLocation().state?.booking;
  return (
    <section className="success-page">
      <CheckCircle />
      <span className="eyebrow dark">BOOKING CONFIRMED</span>
      <h1>You're on the guest list!</h1>
      <p>Your ticket is ready. Your QR code is available in My Tickets.</p>
      {booking && <div className="booking-code">Booking code <strong>{booking.bookingCode}</strong></div>}
      <Link className="button button-primary" to="/tickets">View my tickets</Link>
    </section>
  );
}
