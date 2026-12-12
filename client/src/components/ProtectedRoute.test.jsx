import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import ProtectedRoute from './ProtectedRoute';

const authState = { user: null, loading: false };
vi.mock('../context/AuthContext', () => ({ useAuth: () => authState }));

function renderRoute(roles) {
  return render(
    <MemoryRouter initialEntries={['/private']}>
      <Routes>
        <Route path="/private" element={<ProtectedRoute roles={roles}><p>Private content</p></ProtectedRoute>} />
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  test('redirects anonymous users to login', () => {
    authState.user = null;
    renderRoute();
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  test('redirects users without the required role to home', () => {
    authState.user = { role: 'attendee' };
    renderRoute(['admin']);
    expect(screen.getByText('Home page')).toBeInTheDocument();
  });
});
