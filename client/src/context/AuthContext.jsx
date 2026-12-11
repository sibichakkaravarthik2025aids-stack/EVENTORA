import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('eventora_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('eventora_token')));

  useEffect(() => {
    const token = localStorage.getItem('eventora_token');
    if (!token) return;
    api
      .get('/auth/me')
      .then(({ data }) => {
        setUser(data.user);
        localStorage.setItem('eventora_user', JSON.stringify(data.user));
      })
      .catch(() => {
        localStorage.removeItem('eventora_token');
        localStorage.removeItem('eventora_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const authenticate = (data) => {
    localStorage.setItem('eventora_token', data.token);
    localStorage.setItem('eventora_user', JSON.stringify(data.user));
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local credentials even when the server session is already unavailable.
    }
    localStorage.removeItem('eventora_token');
    localStorage.removeItem('eventora_user');
    setUser(null);
  };

  const value = useMemo(() => ({ user, loading, authenticate, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
