import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { loadApiBaseUrl } from '../config/api';
import apiClient, {
  extractApiError,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../services/apiClient';

const USER_KEY = 'smes_auth_user';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    await setStoredToken(null);
    await SecureStore.deleteItemAsync(USER_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      SecureStore.deleteItemAsync(USER_KEY).catch(() => {});
    });

    (async () => {
      try {
        await loadApiBaseUrl();
        const token = await getStoredToken();
        if (token) {
          const cachedUser = await SecureStore.getItemAsync(USER_KEY);
          if (cachedUser) {
            setUser(JSON.parse(cachedUser));
          }
          const res = await apiClient.get('/me');
          const freshUser = res.data?.data?.user || null;
          setUser(freshUser);
          if (freshUser) {
            await SecureStore.setItemAsync(USER_KEY, JSON.stringify(freshUser));
          }
        }
      } catch (e) {
        await clearSession();
      } finally {
        setLoading(false);
      }
    })();
  }, [clearSession]);

  const login = async (email, password) => {
    const res = await apiClient.post('/login', {
      email: email.trim(),
      password,
      device_name: 'smes-mobile-app',
    });
    const { token, user: loggedUser } = res.data.data;
    await setStoredToken(token);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(loggedUser));
    setUser(loggedUser);
    return loggedUser;
  };

  const logout = async () => {
    try {
      await apiClient.post('/logout');
    } catch (e) {
      // ignore network/logout errors
    } finally {
      await clearSession();
    }
  };

  const refreshProfile = async () => {
    try {
      const res = await apiClient.get('/me');
      const freshUser = res.data?.data?.user || null;
      setUser(freshUser);
      if (freshUser) {
        await SecureStore.setItemAsync(USER_KEY, JSON.stringify(freshUser));
      }
      return freshUser;
    } catch (e) {
      throw new Error(extractApiError(e, 'Failed to refresh profile'));
    }
  };

  const hasPermission = useCallback(
    (permission) => {
      if (!user) return false;
      const roles = user.roles || [];
      if (roles.includes('Super Admin')) return true;
      const perms = user.permissions || [];
      return perms.includes(permission);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        refreshProfile,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
