import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const HR_API_BASE_URL = 'https://hr.sandadiyamarine.lk/api';
const HR_TOKEN_KEY = 'smes_hr_auth_token';

export async function getStoredHrToken() {
  return SecureStore.getItemAsync(HR_TOKEN_KEY);
}

export async function setStoredHrToken(token) {
  if (token) {
    await SecureStore.setItemAsync(HR_TOKEN_KEY, token);
  } else {
    await SecureStore.deleteItemAsync(HR_TOKEN_KEY);
  }
}

const hrApiClient = axios.create({
  baseURL: HR_API_BASE_URL,
  timeout: 30000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

hrApiClient.interceptors.request.use(async (config) => {
  const token = await getStoredHrToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default hrApiClient;
