import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_BASE } from './config';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.get(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('token');
        setToken(null);
      })
      .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const signup = async (name, email, password) => {
    const res = await axios.post(`${API_BASE}/api/auth/signup`, { name, email, password });
    localStorage.setItem('token', res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
  };

  const login = async (email, password) => {
    const res = await axios.post(`${API_BASE}/api/auth/login`, { email, password });
    localStorage.setItem('token', res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  const updateUserRewards = useCallback((rewardData) => {
    if (!rewardData) return;
    setUser(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        weeklyScore: typeof rewardData.weeklyScore === 'number' ? rewardData.weeklyScore : prev.weeklyScore,
        totalScore: typeof rewardData.totalScore === 'number' ? rewardData.totalScore : prev.totalScore,
        weekStartDate: rewardData.weekStartDate || prev.weekStartDate,
        nextResetDate: rewardData.nextResetDate || prev.nextResetDate,
        weeklyGoal: rewardData.weeklyGoal || prev.weeklyGoal,
        streakDays: typeof rewardData.streakDays === 'number' ? rewardData.streakDays : prev.streakDays,
        badges: Array.isArray(rewardData.badges) ? rewardData.badges : prev.badges
      };
    });
  }, []);

  const refreshRewards = useCallback(async () => {
    if (!token) return null;
    try {
      const res = await axios.get(`${API_BASE}/api/user/rewards`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUserRewards(res.data);
      return res.data;
    } catch {
      return null;
    }
  }, [token, updateUserRewards]);

  const requestPasswordReset = async (email) => {
    const res = await axios.post(`${API_BASE}/api/auth/forgot-password`, { email });
    return res.data;
  };

  const resetPassword = async (email, code, newPassword) => {
    const res = await axios.post(`${API_BASE}/api/auth/reset-password`, {
      email,
      code,
      newPassword
    });
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signup,
        login,
        logout,
        updateUserRewards,
        refreshRewards,
        requestPasswordReset,
        resetPassword
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
