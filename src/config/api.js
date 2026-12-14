import * as SecureStore from 'expo-secure-store';

export const DEFAULT_API_BASE_URL = 'https://invoice.sandadiyamarine.lk/api';
const BASE_URL_STORAGE_KEY = 'smes_api_base_url';

let currentBaseUrl = DEFAULT_API_BASE_URL;

export async function loadApiBaseUrl() {
  try {
    const saved = await SecureStore.getItemAsync(BASE_URL_STORAGE_KEY);
    if (saved && saved.trim().length > 0) {
      currentBaseUrl = saved.trim().replace(/\/+$/, '');
    }
  } catch (e) {
    currentBaseUrl = DEFAULT_API_BASE_URL;
  }
  return currentBaseUrl;
}

export function getApiBaseUrl() {
  return currentBaseUrl;
}

export async function setApiBaseUrl(url) {
  const normalized = (url || DEFAULT_API_BASE_URL).trim().replace(/\/+$/, '');
  currentBaseUrl = normalized;
  await SecureStore.setItemAsync(BASE_URL_STORAGE_KEY, normalized);
  return currentBaseUrl;
}
