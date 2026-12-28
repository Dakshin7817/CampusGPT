import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, clearStoredSession, getStoredToken, setStoredSession } from '../lib/api';
import type { AuthResponse, User, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    role: UserRole;
    department?: string;
    semester?: string;
  }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [loading, setLoading] = useState<boolean>(true);

  const logout = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const t = getStoredToken();
    if (!t) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get<User>('/auth/me');
      setUser(data);
      setToken(t);
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshUser();
    const onUnauth = () => logout();
    window.addEventListener('campusgpt:unauthorized', onUnauth);
    return () => window.removeEventListener('campusgpt:unauthorized', onUnauth);
  }, [refreshUser, logout]);

  const login = async (email: string, password: string): Promise<User> => {
    const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
    setStoredSession(data.access_token, data.user);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: {
    email: string;
    password: string;
    full_name: string;
    role: UserRole;
    department?: string;
    semester?: string;
  }): Promise<User> => {
    const { data } = await api.post<AuthResponse>('/auth/register', payload);
    setStoredSession(data.access_token, data.user);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
