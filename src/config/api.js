import * as SecureStore from 'expo-secure-store';

export const ENVIRONMENTS = {
  live: {
    key: 'live',
    label: 'Live (Production)',
    smesApiUrl: 'https://invoice.sandadiyamarine.lk/api',
    hrApiUrl: 'https://hr.sandadiyamarine.lk/api',
  },
  sandbox: {
    key: 'sandbox',
    label: 'Sandbox',
    smesApiUrl: 'https://invoicesmes.icode.com.lk/api',
    hrApiUrl: 'https://hrsmes.icode.com.lk/api',
  },
};

export const DEFAULT_API_BASE_URL = ENVIRONMENTS.live.smesApiUrl;
export const DEFAULT_HR_API_BASE_URL = ENVIRONMENTS.live.hrApiUrl;
const ENV_STORAGE_KEY = 'smes_api_environment';

let currentEnvironment = 'live';

export async function loadApiEnvironment() {
  try {
    const saved = await SecureStore.getItemAsync(ENV_STORAGE_KEY);
    if (saved && ENVIRONMENTS[saved]) {
      currentEnvironment = saved;
    } else {
      currentEnvironment = 'live';
    }
  } catch (e) {
    currentEnvironment = 'live';
  }
  return currentEnvironment;
}

export function getApiEnvironment() {
  return currentEnvironment;
}

export async function setApiEnvironment(envKey) {
  const next = ENVIRONMENTS[envKey] ? envKey : 'live';
  currentEnvironment = next;
  await SecureStore.setItemAsync(ENV_STORAGE_KEY, next);
  return currentEnvironment;
}

export function getApiBaseUrl() {
  return (ENVIRONMENTS[currentEnvironment] || ENVIRONMENTS.live).smesApiUrl;
}

export function getHrApiBaseUrl() {
  return (ENVIRONMENTS[currentEnvironment] || ENVIRONMENTS.live).hrApiUrl;
}

// Kept for backwards compatibility with AuthContext startup
export async function loadApiBaseUrl() {
  await loadApiEnvironment();
  return getApiBaseUrl();
}
