import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export async function getItemAsync(key) {
  if (Platform.OS === 'web') {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function setItemAsync(key, value) {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, String(value));
      }
    } catch {
      // Ignore storage quota or private-mode errors on web
    }
    return;
  }
  await SecureStore.setItemAsync(key, String(value));
}

export async function deleteItemAsync(key) {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors on web
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
