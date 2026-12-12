import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import api from '../api';
import { AuthPage } from './Auth';

const authenticate = vi.fn();

vi.mock('../api', () => ({ default: { post: vi.fn() } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ authenticate }) }));

describe('authentication form', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('submits valid login and authenticates the returned session', async () => {
    api.post.mockResolvedValue({ data: { token: 'access-token', user: { role: 'attendee' } } });
    render(<MemoryRouter><AuthPage mode="login" /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'user@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'StrongPass1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/login', {
      email: 'user@example.test',
      password: 'StrongPass1',
    }));
    expect(authenticate).toHaveBeenCalledWith(expect.objectContaining({ token: 'access-token' }));
  });

  test('submits the registration payload and authenticates the new account', async () => {
    api.post.mockResolvedValue({ data: { token: 'access-token', user: { role: 'attendee' } } });
    render(<MemoryRouter><AuthPage mode="register" /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'New Attendee' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'new@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'StrongPass1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/register', {
      name: 'New Attendee',
      email: 'new@example.test',
      password: 'StrongPass1',
      role: 'attendee',
    }));
    expect(authenticate).toHaveBeenCalledWith(expect.objectContaining({ token: 'access-token' }));
  });

  test('shows API errors and clears the busy state', async () => {
    api.post.mockRejectedValue(new Error('Invalid email or password'));
    render(<MemoryRouter><AuthPage mode="login" /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'user@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'StrongPass1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
});
