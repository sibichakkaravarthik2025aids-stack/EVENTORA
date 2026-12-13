
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import api, {
  setAccessToken,
  setCsrfToken,
} from '../api';

const AuthContext = createContext(null);

// Prevent duplicate refresh requests in React StrictMode.
let restoreSessionPromise = null;

function restoreSession() {
  if (!restoreSessionPromise) {
    restoreSessionPromise = (async () => {
      const { data: csrfData } = await api.get('/auth/csrf-token');

      setCsrfToken(csrfData.csrfToken);

      const { data } = await api.post('/auth/refresh');

      setAccessToken(data.token);

      return data.user;
    })().finally(() => {
      restoreSessionPromise = null;
    });
  }

  return restoreSessionPromise;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const initializeAuth = async () => {
      try {
        const restoredUser = await restoreSession();

        if (active) {
          setUser(restoredUser);
        }
      } catch (error) {
        setAccessToken();

        if (active) {
          setUser(null);
        }

        console.error(
          'Session restoration failed:',
          error.response?.data || error.message
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    initializeAuth();

    const expireSession = () => {
      setAccessToken();
      setUser(null);
    };

    window.addEventListener(
      'eventora:session-expired',
      expireSession
    );

    return () => {
      active = false;

      window.removeEventListener(
        'eventora:session-expired',
        expireSession
      );
    };
  }, []);

  const authenticate = (data) => {
    setAccessToken(data.token);
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      console.error('Logout error:', error.message);
    } finally {
      setAccessToken();
      setUser(null);
    }
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      authenticate,
      logout,
    }),
    [user, loading]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
