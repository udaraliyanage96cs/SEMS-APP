import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { loadApiEnvironment, setApiEnvironment } from '../config/api';
import apiClient, {
  extractApiError,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../services/apiClient';
import hrApiClient, { getStoredHrToken, setStoredHrToken } from '../services/hrApiClient';

const USER_KEY = 'smes_auth_user';
const HR_USER_KEY = 'smes_hr_auth_user';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [hrUser, setHrUser] = useState(null);
  const [apiEnvironment, setApiEnvState] = useState('live');
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    await setStoredToken(null);
    await setStoredHrToken(null);
    await SecureStore.deleteItemAsync(USER_KEY);
    await SecureStore.deleteItemAsync(HR_USER_KEY);
    setUser(null);
    setHrUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setHrUser(null);
      SecureStore.deleteItemAsync(USER_KEY).catch(() => {});
      SecureStore.deleteItemAsync(HR_USER_KEY).catch(() => {});
      setStoredHrToken(null).catch(() => {});
    });

    (async () => {
      try {
        const env = await loadApiEnvironment();
        setApiEnvState(env);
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

        const hrToken = await getStoredHrToken();
        if (hrToken) {
          const cachedHrUser = await SecureStore.getItemAsync(HR_USER_KEY);
          if (cachedHrUser) {
            setHrUser(JSON.parse(cachedHrUser));
          }
          try {
            const hrRes = await hrApiClient.get('/me');
            const freshHrUser = hrRes.data?.data?.user || null;
            setHrUser(freshHrUser);
            if (freshHrUser) {
              await SecureStore.setItemAsync(HR_USER_KEY, JSON.stringify(freshHrUser));
            }
          } catch (e) {
            await setStoredHrToken(null);
            await SecureStore.deleteItemAsync(HR_USER_KEY);
            setHrUser(null);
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
    const trimmedEmail = email.trim();

    // 1. Primary SMES login
    const res = await apiClient.post('/login', {
      email: trimmedEmail,
      password,
      device_name: 'smes-mobile-app',
    });
    const { token, user: loggedUser } = res.data.data;
    await setStoredToken(token);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(loggedUser));
    setUser(loggedUser);

    // 2. Seamless HR login with the same credentials
    try {
      const hrRes = await hrApiClient.post('/login', {
        email: trimmedEmail,
        password,
        device_name: 'smes-mobile-app',
      });
      const { token: hrToken, user: loggedHrUser } = hrRes.data.data;
      await setStoredHrToken(hrToken);
      await SecureStore.setItemAsync(HR_USER_KEY, JSON.stringify(loggedHrUser));
      setHrUser(loggedHrUser);
    } catch (e) {
      await setStoredHrToken(null);
      await SecureStore.deleteItemAsync(HR_USER_KEY);
      setHrUser(null);
    }

    return loggedUser;
  };

  const logout = async () => {
    try {
      await Promise.allSettled([
        apiClient.post('/logout'),
        hrApiClient.post('/logout'),
      ]);
    } finally {
      await clearSession();
    }
  };

  const switchEnvironment = async (targetEnv) => {
    if (targetEnv === apiEnvironment) return;
    try {
      await Promise.allSettled([
        apiClient.post('/logout'),
        hrApiClient.post('/logout'),
      ]);
    } finally {
      const savedEnv = await setApiEnvironment(targetEnv);
      setApiEnvState(savedEnv);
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

      const hrToken = await getStoredHrToken();
      if (hrToken) {
        try {
          const hrRes = await hrApiClient.get('/me');
          const freshHrUser = hrRes.data?.data?.user || null;
          setHrUser(freshHrUser);
          if (freshHrUser) {
            await SecureStore.setItemAsync(HR_USER_KEY, JSON.stringify(freshHrUser));
          }
        } catch (e) {
          // ignore HR refresh errors
        }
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

  const hasHrPermission = useCallback(
    (permission) => {
      if (!hrUser) return false;
      const roles = hrUser.roles || [];
      if (roles.includes('admin') || roles.includes('Super Admin')) return true;
      const perms = hrUser.permissions || [];
      return perms.includes(permission);
    },
    [hrUser]
  );

  const isAdmin = Boolean(
    user?.roles?.includes('admin') || user?.roles?.includes('Super Admin')
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        hrUser,
        apiEnvironment,
        isAdmin,
        loading,
        login,
        logout,
        switchEnvironment,
        refreshProfile,
        hasPermission,
        hasHrPermission,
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
