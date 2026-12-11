import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import api from '../api';
import EventCard from './EventCard';

vi.mock('../api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'attendee-1' } }),
}));

const event = {
  _id: 'event-1',
  title: 'Test Event',
  category: 'Music',
  city: 'Chennai',
  venue: 'Hall',
  startAt: '2030-01-01T10:00:00Z',
  ticketTiers: [{ price: 100 }],
};

describe('EventCard wishlist', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({ data: { saved: false } });
  });

  test('rolls back an optimistic add when the API fails', async () => {
    api.post.mockRejectedValue(new Error('Wishlist unavailable'));
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<MemoryRouter><EventCard event={event} /></MemoryRouter>);

    const button = await screen.findByRole('button', { name: 'Add to wishlist' });
    fireEvent.click(button);

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/wishlist/event-1'));
    await waitFor(() => expect(button).toHaveAttribute('aria-label', 'Add to wishlist'));
  });
});
