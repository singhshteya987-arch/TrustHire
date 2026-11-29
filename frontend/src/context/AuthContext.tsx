/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest } from '@/lib/api';
import { AuthUser, UserRole } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserRole>;
  register: (payload: Record<string, unknown>) => Promise<UserRole>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  getDashboardPath: (role: UserRole) => string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getDashboardPath(role: UserRole): string {
  switch (role) {
    case 'CANDIDATE':
      return '/candidate/dashboard';
    case 'HR':
      return '/hr/dashboard';
    case 'COMPANY':
      return '/company/dashboard';
    case 'ADMIN':
    case 'PLATFORM_ADMIN':
      return '/admin/dashboard';
    default:
      return '/';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('trusthire_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = async () => {
    const storedToken = localStorage.getItem('trusthire_token');
    if (!storedToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: AuthUser }>('/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('trusthire_token');
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string): Promise<UserRole> => {
    const data = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    localStorage.setItem('trusthire_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user.role;
  };

  const register = async (payload: Record<string, unknown>): Promise<UserRole> => {
    const data = await apiRequest<{ token: string; user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    localStorage.setItem('trusthire_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user.role;
  };

  const logout = () => {
    localStorage.removeItem('trusthire_token');
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
        getDashboardPath,
      }}
    >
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
