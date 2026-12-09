import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('agritwin_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('agritwin_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('agritwin_token')));

  const refreshUser = useCallback(async () => {
    const t = localStorage.getItem('agritwin_token');
    if (!t) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      const u = res.data?.data?.user;
      setUser(u);
      localStorage.setItem('agritwin_user', JSON.stringify(u));
    } catch (err) {
      if (err?.response?.status === 401) {
        localStorage.removeItem('agritwin_token');
        localStorage.removeItem('agritwin_user');
        setToken(null);
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, user: loggedUser } = res.data.data;
    localStorage.setItem('agritwin_token', newToken);
    localStorage.setItem('agritwin_user', JSON.stringify(loggedUser));
    setToken(newToken);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { token: newToken, user: createdUser } = res.data.data;
    localStorage.setItem('agritwin_token', newToken);
    localStorage.setItem('agritwin_user', JSON.stringify(createdUser));
    setToken(newToken);
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('agritwin_token');
    localStorage.removeItem('agritwin_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
