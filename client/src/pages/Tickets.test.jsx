import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import api from '../api';
import Tickets from './Tickets';

vi.mock('../api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

describe('Tickets', () => {
  beforeEach(() => vi.clearAllMocks());

  test('shows the empty state when the attendee has no bookings', async () => {
    api.get.mockResolvedValue({ data: { bookings: [] } });
    render(<Tickets />);
    expect(await screen.findByText("You haven't booked any events yet.")).toBeInTheDocument();
  });

  test('shows a loading error when tickets cannot be loaded', async () => {
    api.get.mockRejectedValue(new Error('Tickets unavailable'));
    render(<Tickets />);
    expect(await screen.findByText('Tickets unavailable')).toBeInTheDocument();
  });
});
