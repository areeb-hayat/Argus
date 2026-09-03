// argus/app/context/AuthContext.tsx
'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { ITStaff } from '../types';

interface AuthContextType {
  user: ITStaff | null;
  login: (staff: ITStaff) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ITStaff | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('argus_user');
      if (stored) setUser(JSON.parse(stored));
    } catch {
      localStorage.removeItem('argus_user');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = (staff: ITStaff) => {
    setUser(staff);
    localStorage.setItem('argus_user', JSON.stringify(staff));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('argus_user');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}