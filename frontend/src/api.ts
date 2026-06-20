import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const TOKEN_KEY = 'aadtech_token';
const USER_KEY = 'aadtech_user';

export type AuthUser = {
  id: string;
  username: string;
  name: string;
  role: string;
  email?: string;
};

async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function saveAuth(token: string, user: AuthUser) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function clearAuth() {
  await AsyncStorage.removeItem(TOKEN_KEY);
  await AsyncStorage.removeItem(USER_KEY);
}

export async function getStoredUser(): Promise<AuthUser | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

async function request(path: string, init: RequestInit = {}): Promise<any> {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}/api${path}`, { ...init, headers });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  login: (username: string, password: string) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => request('/auth/me'),
  dashboardKpis: () => request('/dashboard/kpis'),
  energyTrend: () => request('/dashboard/energy-trend'),
  areaDp: () => request('/dashboard/area-dp'),
  listAhus: (status?: string) =>
    request(`/ahus${status && status !== 'all' ? `?status=${status}` : ''}`),
  getAhu: (id: string) => request(`/ahus/${id}`),
  ahuTrend: (id: string) => request(`/ahus/${id}/trend`),
  listFans: () => request('/fans'),
  fanKpis: () => request('/fans/kpis'),
  listAlarms: (severity?: string) =>
    request(`/alarms${severity && severity !== 'all' ? `?severity=${severity}` : ''}`),
  acknowledgeAlarm: (id: string) =>
    request(`/alarms/${id}/acknowledge`, { method: 'POST' }),
  whatsappAlarm: (id: string, phone: string) =>
    request(`/alarms/${id}/whatsapp`, {
      method: 'POST',
      body: JSON.stringify({ phone, alarm_id: id }),
    }),
  getSettings: () => request('/settings'),
  updateSettings: (s: any) => request('/settings', { method: 'PUT', body: JSON.stringify(s) }),
  reportEcFan: () => request('/reports/ec-fan-performance'),
};
