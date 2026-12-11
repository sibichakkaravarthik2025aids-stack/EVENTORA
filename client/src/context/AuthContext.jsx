import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api, { setAccessToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        await api.get('/auth/csrf-token');
        const { data } = await api.post('/auth/refresh');
        setAccessToken(data.token);
        setUser(data.user);
      } catch {
        setAccessToken();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    restoreSession();
    const expireSession = () => {
      setAccessToken();
      setUser(null);
    };
    globalThis.addEventListener?.('eventora:session-expired', expireSession);
    return () => globalThis.removeEventListener?.('eventora:session-expired', expireSession);
  }, []);

  const authenticate = (data) => {
    setAccessToken(data.token);
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local credentials even when the server session is already unavailable.
    }
    setAccessToken();
    setUser(null);
  };

  const value = useMemo(() => ({ user, loading, authenticate, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
