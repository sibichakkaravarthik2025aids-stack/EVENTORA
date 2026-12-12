import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import api from '../api';
import Events from './Events';

vi.mock('../api', () => ({ default: { get: vi.fn() } }));
vi.mock('../components/EventCard', () => ({ default: ({ event }) => <p>{event.title}</p> }));

describe('events listing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({ data: { events: [] } });
  });

  test('shows empty state after loading an empty result', async () => {
    render(<MemoryRouter><Events /></MemoryRouter>);
    expect(screen.getByText('Loading events...')).toBeInTheDocument();
    expect(await screen.findByText('No events match your search.')).toBeInTheDocument();
  });

  test('renders returned events', async () => {
    api.get.mockResolvedValue({ data: { events: [{ _id: '1', title: 'Local Concert' }] } });
    render(<MemoryRouter><Events /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('Local Concert')).toBeInTheDocument());
  });
});
