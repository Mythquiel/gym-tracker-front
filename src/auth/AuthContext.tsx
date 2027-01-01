import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authApi, AuthResponse } from '@/api/authService';
import { classifyLoadError, type LoadErrorKind } from '@/lib/loadState';

interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /** Set when the saved session could not be checked because the server/network failed (the user is NOT logged out). */
  sessionError: LoadErrorKind | null;
  reloadSession: () => void;
  login: (login: string, password: string) => Promise<void>;
  register: (email: string, username: string, password: string, inviteCode: string, displayName?: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

function saveTokens(data: AuthResponse) {
  localStorage.setItem('accessToken', data.accessToken);
  localStorage.setItem('refreshToken', data.refreshToken);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<LoadErrorKind | null>(null);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setLoading(false);
      return;
    }
    setSessionError(null);
    try {
      const { data } = await authApi.me();
      setUser(data);
    } catch (err: any) {
      const status = err?.response?.status;
      // Only a refused session ends it. A network or server failure keeps the tokens, so a retry can still succeed.
      if (status === 401 || status === 403) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      } else {
        setSessionError(classifyLoadError(err, navigator.onLine !== false));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const reloadSession = useCallback(() => {
    setLoading(true);
    void loadUser();
  }, [loadUser]);

  const login = async (loginValue: string, password: string) => {
    const { data } = await authApi.login({ login: loginValue, password });
    saveTokens(data);
    setUser(data.user);
  };

  const register = async (email: string, username: string, password: string, inviteCode: string, displayName?: string) => {
    const { data } = await authApi.register({ email, username, password, inviteCode, displayName });
    saveTokens(data);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setSessionError(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, reloadSession, login, register, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
