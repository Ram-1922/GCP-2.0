import axios, { AxiosError } from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import {
  Checklist,
  ChecklistMemberPermissions,
  ConnectedMemberRecord,
  ConnectionRecord,
  ConnectionStatus,
  PaymentEntry,
  PaymentMethod,
  UserProfile,
} from '@/types/checklist';
import { getAuthToken } from '@/utils/token-storage';

const DEPLOYED_API_URL = 'https://gcp-2-0.vercel.app';

function buildCandidateBaseUrls(): string[] {
  const candidates: string[] = [];
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    candidates.push(envUrl.replace(/\/$/, ''));
  }

  // Primary deployed backend URL on Vercel
  if (DEPLOYED_API_URL) {
    candidates.push(DEPLOYED_API_URL);
  }

  // Local development fallbacks (adb reverse / Metro LAN / Android emulator)
  candidates.push('http://127.0.0.1:4000');
  candidates.push('http://localhost:4000');

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (typeof hostUri === 'string' && hostUri.length > 0) {
    const host = hostUri.split(':')[0];
    if (host && host !== '127.0.0.1' && host !== 'localhost') {
      candidates.push(`http://${host}:4000`);
    }
  }

  if (Platform.OS === 'android') {
    candidates.push('http://10.0.2.2:4000');
  }

  return Array.from(new Set(candidates));
}

const BASE_URLS = buildCandidateBaseUrls();
let activeBaseUrl = BASE_URLS[0] ?? DEPLOYED_API_URL;

const httpClient = axios.create({
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface ApiTelemetryEvent {
  ok: boolean;
  latencyMs: number;
  isNetworkError: boolean;
}

type ApiTelemetryListener = (event: ApiTelemetryEvent) => void;
const telemetryListeners = new Set<ApiTelemetryListener>();

export function registerApiTelemetryListener(listener: ApiTelemetryListener): () => void {
  telemetryListeners.add(listener);
  return () => {
    telemetryListeners.delete(listener);
  };
}

function emitTelemetry(event: ApiTelemetryEvent) {
  for (const listener of telemetryListeners) {
    try {
      listener(event);
    } catch {
      // ignore listener errors
    }
  }
}

export function getActiveApiBaseUrl(): string {
  return activeBaseUrl;
}

export async function measureBackendHealth(
  timeoutMs = 8000
): Promise<{ ok: boolean; latencyMs: number }> {
  const startedAt = Date.now();
  try {
    const res = await httpClient.get<{ ok?: boolean; dbConnected?: boolean }>(
      `${activeBaseUrl}/api/health`,
      { timeout: timeoutMs }
    );
    const latencyMs = Date.now() - startedAt;
    if (res.status >= 200 && res.status < 300 && res.data?.ok) {
      const ok = res.data.dbConnected !== false;
      return { ok, latencyMs };
    }
  } catch {
    // Fall through to probing candidates
  }

  const discovered = await probeHealthyBaseUrl(activeBaseUrl, Math.min(timeoutMs, 4500));
  const latencyMs = Date.now() - startedAt;
  return { ok: Boolean(discovered), latencyMs };
}

export interface InternetQualityResult {
  internetReachable: boolean;
  latencyMs: number;
  isLow: boolean;
  backendOk: boolean;
}

const LOW_INTERNET_RTT_MS = 2200;
const WARM_CONFIRM_TRIGGER_MS = 1500;

async function probeEndpointRtt(
  url: string,
  timeoutMs: number,
  noCors = false
): Promise<{ ok: boolean; latencyMs: number }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const startedAt = Date.now();
  const separator = url.includes('?') ? '&' : '?';
  const cacheBustedUrl = `${url}${separator}_t=${startedAt}`;

  try {
    const response = await fetch(cacheBustedUrl, {
      method: 'GET',
      cache: 'no-store',
      mode: noCors ? 'no-cors' : undefined,
      signal: controller?.signal,
    });
    const latencyMs = Date.now() - startedAt;
    if (noCors || response.ok || response.status === 204 || response.status === 200) {
      return { ok: true, latencyMs };
    }
    return { ok: false, latencyMs };
  } catch {
    return { ok: false, latencyMs: Date.now() - startedAt };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function probeAnyPublicEndpoint(
  timeoutMs: number
): Promise<{ ok: boolean; latencyMs: number; url: string | null }> {
  if (Platform.OS === 'web') {
    const webUrl = 'https://connectivitycheck.gstatic.com/generate_204';
    const r = await probeEndpointRtt(webUrl, timeoutMs, true);
    return { ok: r.ok, latencyMs: r.latencyMs, url: r.ok ? webUrl : null };
  }

  const primaryUrl = 'https://connectivitycheck.gstatic.com/generate_204';
  const primary = await probeEndpointRtt(primaryUrl, Math.min(timeoutMs, 4500));
  if (primary.ok) {
    return { ok: true, latencyMs: primary.latencyMs, url: primaryUrl };
  }

  const fallbackUrls = [
    'https://cp.cloudflare.com/generate_204',
    'https://clients3.google.com/generate_204',
  ];
  const fallbackResults = await Promise.all(
    fallbackUrls.map(async (u) => ({
      url: u,
      ...(await probeEndpointRtt(u, Math.min(timeoutMs, 4500))),
    }))
  );
  const passing = fallbackResults
    .filter((r) => r.ok)
    .sort((a, b) => a.latencyMs - b.latencyMs)[0];

  if (passing) {
    return { ok: true, latencyMs: passing.latencyMs, url: passing.url };
  }
  return { ok: false, latencyMs: timeoutMs, url: null };
}

/**
 * Accurately verifies real internet reachability & RTT independently of Vercel/MongoDB cold starts.
 * Uses a warm 2nd confirmation probe when the 1st probe is slow so initial DNS/TLS handshakes
 * do not falsely trigger "Low internet connection".
 */
export async function measureInternetQuality(
  timeoutMs = 5000
): Promise<InternetQualityResult> {
  const publicProbe = await probeAnyPublicEndpoint(timeoutMs);

  if (publicProbe.ok) {
    let effectiveLatency = publicProbe.latencyMs;

    if (effectiveLatency >= WARM_CONFIRM_TRIGGER_MS && publicProbe.url) {
      const warmProbe = await probeEndpointRtt(
        publicProbe.url,
        4500,
        Platform.OS === 'web'
      );
      if (warmProbe.ok) {
        effectiveLatency = warmProbe.latencyMs;
      }
    }

    return {
      internetReachable: true,
      latencyMs: effectiveLatency,
      isLow: effectiveLatency >= LOW_INTERNET_RTT_MS,
      backendOk: true,
    };
  }

  // Fallback to backend /api/health (handles local/LAN dev servers or restricted networks)
  const backendHealth = await measureBackendHealth(Math.min(timeoutMs, 5500));
  if (backendHealth.ok) {
    return {
      internetReachable: true,
      latencyMs: backendHealth.latencyMs,
      isLow: backendHealth.latencyMs >= LOW_INTERNET_RTT_MS * 1.5,
      backendOk: true,
    };
  }

  return {
    internetReachable: false,
    latencyMs: backendHealth.latencyMs,
    isLow: false,
    backendOk: false,
  };
}

export async function checkBackendHealth(timeoutMs = 8000): Promise<boolean> {
  const result = await measureBackendHealth(timeoutMs);
  return result.ok;
}

export async function ensureBackendConnected(maxWaitMs = 10000): Promise<boolean> {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    const ok = await checkBackendHealth(Math.min(6000, Math.max(2000, deadline - Date.now())));
    if (ok) return true;
    const remaining = deadline - Date.now();
    if (remaining <= 400) break;
    await new Promise((resolve) => setTimeout(resolve, Math.min(1400, remaining)));
  }
  return false;
}

export class ApiError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function isNetworkFailureError(err: unknown): boolean {
  if (err instanceof ApiError) {
    if (!err.status) return true;
    if (err.status === 502 || err.status === 503 || err.status === 504) return true;
    return (
      err.code === 'ECONNABORTED' ||
      err.code === 'ERR_NETWORK' ||
      err.code === 'ETIMEDOUT' ||
      err.code === 'ECONNRESET'
    );
  }
  if (axios.isAxiosError(err)) {
    if (!err.response) return true;
    const status = err.response.status;
    return status === 502 || status === 503 || status === 504;
  }
  return false;
}

function extractApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const axErr = err as AxiosError<{ error?: string }>;
    const msg = axErr.response?.data?.error;
    if (typeof msg === 'string' && msg.trim()) {
      return msg;
    }
    if (axErr.code === 'ECONNABORTED' || !axErr.response) {
      return 'Unable to reach the server. Please check your internet connection and try again.';
    }
    return axErr.message || 'Request failed.';
  }
  if (err instanceof Error) return err.message;
  return 'Unexpected error occurred.';
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError(err)) {
    const axErr = err as AxiosError<{ error?: string }>;
    return new ApiError(extractApiError(err), axErr.response?.status, axErr.code);
  }
  if (err instanceof Error) {
    return new ApiError(err.message);
  }
  return new ApiError('Unexpected error occurred.');
}

async function probeHealthyBaseUrl(
  excludeUrl?: string,
  timeoutMs = 5000
): Promise<string | null> {
  const candidates = BASE_URLS.filter((u) => u !== excludeUrl);
  if (candidates.length === 0) return null;

  return new Promise((resolve) => {
    let settled = false;
    let remaining = candidates.length;

    for (const candidate of candidates) {
      httpClient
        .get(`${candidate}/api/health`, { timeout: timeoutMs })
        .then((res) => {
          if (!settled && res.status >= 200 && res.status < 300) {
            settled = true;
            activeBaseUrl = candidate;
            resolve(candidate);
          }
        })
        .catch(() => {
          // ignore failing candidate
        })
        .finally(() => {
          remaining -= 1;
          if (!settled && remaining <= 0) {
            resolve(null);
          }
        });
    }
  });
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  options?: {
    data?: unknown;
    params?: Record<string, string | undefined>;
    auth?: boolean;
    timeoutMs?: number;
  }
): Promise<T> {
  const token = options?.auth !== false ? await getAuthToken() : null;
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const timeout = options?.timeoutMs ?? 20000;
  const startedAt = Date.now();

  try {
    const response = await httpClient.request<T>({
      method,
      url: `${activeBaseUrl}${path}`,
      data: options?.data,
      params: options?.params,
      headers,
      timeout,
    });
    emitTelemetry({ ok: true, latencyMs: Date.now() - startedAt, isNetworkError: false });
    return response.data;
  } catch (err) {
    if (!axios.isAxiosError(err) || err.response) {
      const apiErr = toApiError(err);
      emitTelemetry({
        ok: false,
        latencyMs: Date.now() - startedAt,
        isNetworkError: isNetworkFailureError(apiErr),
      });
      throw apiErr;
    }

    // Active base URL was unreachable; probe all candidates in parallel and retry once if found
    const discovered = await probeHealthyBaseUrl(activeBaseUrl, 4000);
    if (!discovered) {
      const apiErr = toApiError(err);
      emitTelemetry({ ok: false, latencyMs: Date.now() - startedAt, isNetworkError: true });
      throw apiErr;
    }

    try {
      const retryResponse = await httpClient.request<T>({
        method,
        url: `${discovered}${path}`,
        data: options?.data,
        params: options?.params,
        headers,
        timeout,
      });
      activeBaseUrl = discovered;
      emitTelemetry({ ok: true, latencyMs: Date.now() - startedAt, isNetworkError: false });
      return retryResponse.data;
    } catch (retryErr) {
      const apiErr = toApiError(retryErr);
      emitTelemetry({
        ok: false,
        latencyMs: Date.now() - startedAt,
        isNetworkError: isNetworkFailureError(apiErr),
      });
      throw apiErr;
    }
  }
}

// --- Auth & SMTP Email OTP Endpoints ---

export interface OtpDispatchResponse {
  ok: boolean;
  email: string;
  emailMode?: 'smtp' | 'test';
  previewUrl?: string | null;
  devOtp?: string;
  message: string;
}

export async function requestRegisterOtp(payload: {
  name: string;
  shopName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  password: string;
}): Promise<OtpDispatchResponse> {
  return request('POST', '/api/auth/request-otp', {
    data: payload,
    auth: false,
    timeoutMs: 20000,
  });
}

export async function verifyOtpAndRegister(payload: {
  name: string;
  shopName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  password: string;
  otp: string;
}): Promise<{ token: string; user: UserProfile }> {
  return request('POST', '/api/auth/verify-otp-register', { data: payload, auth: false });
}

export async function loginWithPassword(payload: {
  identifier: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  return request('POST', '/api/auth/login', { data: payload, auth: false });
}

export async function requestLoginOtp(payload: {
  email: string;
}): Promise<OtpDispatchResponse> {
  return request('POST', '/api/auth/request-login-otp', {
    data: payload,
    auth: false,
    timeoutMs: 20000,
  });
}

export async function verifyLoginOtp(payload: {
  email: string;
  otp: string;
}): Promise<{ token: string; user: UserProfile }> {
  return request('POST', '/api/auth/verify-login-otp', { data: payload, auth: false });
}

export async function requestForgotPasswordOtp(payload: {
  email: string;
}): Promise<OtpDispatchResponse> {
  return request('POST', '/api/auth/forgot-password-otp', {
    data: payload,
    auth: false,
    timeoutMs: 20000,
  });
}

export async function resetPasswordWithOtp(payload: {
  email: string;
  otp: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return request('POST', '/api/auth/reset-password', { data: payload, auth: false });
}

export async function fetchCurrentUser(): Promise<{ user: UserProfile }> {
  return request('GET', '/api/auth/me');
}

export async function updateUserProfile(payload: {
  name?: string;
  shopName?: string;
  email?: string;
  countryCode?: string;
  phoneNumber?: string;
  profilePhoto?: string | null;
}): Promise<{ user: UserProfile }> {
  return request('PATCH', '/api/auth/profile', { data: payload });
}

export async function sendEmailVerificationOtp(payload: {
  email: string;
}): Promise<OtpDispatchResponse> {
  return request('POST', '/api/auth/send-email-otp', {
    data: payload,
    timeoutMs: 20000,
  });
}

export async function confirmEmailVerificationOtp(payload: {
  email: string;
  otp: string;
}): Promise<{ user: UserProfile; message: string }> {
  return request('POST', '/api/auth/verify-email-otp', { data: payload });
}

// --- Connection Endpoints (ID-only contacts list) ---

export async function fetchConnections(): Promise<{
  incoming: ConnectionRecord[];
  outgoing: ConnectionRecord[];
  connectedMembers: ConnectedMemberRecord[];
}> {
  return request('GET', '/api/connections');
}

export async function sendConnectionInvite(payload: {
  connectorCode: string;
}): Promise<{ connection: ConnectionRecord; autoApproved?: boolean }> {
  return request('POST', '/api/connections/invite', { data: payload });
}

export async function respondToConnectionInvite(
  connectionId: string,
  status: ConnectionStatus
): Promise<{ connection: ConnectionRecord }> {
  return request('PATCH', `/api/connections/${encodeURIComponent(connectionId)}/respond`, {
    data: { status },
  });
}

export async function deleteConnection(connectionId: string): Promise<{ ok: boolean }> {
  return request('DELETE', `/api/connections/${encodeURIComponent(connectionId)}`);
}

// --- Checklist & Group Endpoints ---

export async function fetchChecklists(): Promise<{
  checklists: Checklist[];
}> {
  return request('GET', '/api/checklists');
}

export async function bulkSyncOwnChecklists(
  checklists: Checklist[]
): Promise<{ checklists: Checklist[] }> {
  return request('POST', '/api/checklists/bulk-sync', { data: { checklists } });
}

export async function apiCreateChecklist(payload: {
  id: string;
  title: string;
  initialPayment: number;
  budget: number;
  paymentMethod: PaymentMethod;
  payments: PaymentEntry[];
  createdAt: number;
}): Promise<{ checklist: Checklist }> {
  return request('POST', '/api/checklists', { data: payload });
}

export async function apiUpdateChecklist(
  checklistId: string,
  payload: {
    ownerId?: string | null;
    title?: string;
    budget?: number;
    paymentMethod?: PaymentMethod;
    isCompleted?: boolean;
    completedAt?: number | null;
    categoryInBillTotals?: Record<string, number>;
  }
): Promise<{ checklist: Checklist }> {
  return request('PATCH', `/api/checklists/${encodeURIComponent(checklistId)}`, {
    data: payload,
    params: payload.ownerId ? { ownerId: payload.ownerId } : undefined,
  });
}

export async function apiDeleteChecklist(checklistId: string): Promise<{ ok: boolean }> {
  return request('DELETE', `/api/checklists/${encodeURIComponent(checklistId)}`);
}

export async function apiAddPayment(
  checklistId: string,
  payload: {
    ownerId?: string | null;
    id: string;
    amount: number;
    paymentMethod: PaymentMethod;
    timestamp: number;
    note?: string;
  }
): Promise<{ checklist: Checklist }> {
  return request('POST', `/api/checklists/${encodeURIComponent(checklistId)}/payments`, {
    data: payload,
    params: payload.ownerId ? { ownerId: payload.ownerId } : undefined,
  });
}

export async function apiAddItem(
  checklistId: string,
  payload: {
    ownerId?: string | null;
    id: string;
    name: string;
    quantity: number;
    weight?: string | null;
    weightKg: number | null;
    category: string;
    createdAt: number;
  }
): Promise<{ checklist: Checklist }> {
  return request('POST', `/api/checklists/${encodeURIComponent(checklistId)}/items`, {
    data: payload,
    params: payload.ownerId ? { ownerId: payload.ownerId } : undefined,
  });
}

export async function apiUpdateItem(
  checklistId: string,
  itemId: string,
  payload: {
    ownerId?: string | null;
    name?: string;
    quantity?: number;
    weight?: string | null;
    weightKg?: number | null;
    category?: string;
    isPurchased?: boolean;
    inBill?: boolean;
    price?: number | null;
    purchasedAt?: number | null;
  }
): Promise<{ checklist: Checklist }> {
  return request(
    'PATCH',
    `/api/checklists/${encodeURIComponent(checklistId)}/items/${encodeURIComponent(itemId)}`,
    {
      data: payload,
      params: payload.ownerId ? { ownerId: payload.ownerId } : undefined,
    }
  );
}

export async function apiDeleteItem(
  checklistId: string,
  itemId: string,
  ownerId?: string | null
): Promise<{ checklist: Checklist }> {
  return request(
    'DELETE',
    `/api/checklists/${encodeURIComponent(checklistId)}/items/${encodeURIComponent(itemId)}`,
    {
      params: ownerId ? { ownerId } : undefined,
    }
  );
}

export async function apiAddChecklistMember(
  checklistId: string,
  payload: {
    memberUserId: string;
    permissions: ChecklistMemberPermissions;
  }
): Promise<{ checklist: Checklist }> {
  return request('POST', `/api/checklists/${encodeURIComponent(checklistId)}/members`, {
    data: payload,
  });
}

export async function apiUpdateChecklistMember(
  checklistId: string,
  memberUserId: string,
  payload: {
    permissions: ChecklistMemberPermissions;
  }
): Promise<{ checklist: Checklist }> {
  return request(
    'PATCH',
    `/api/checklists/${encodeURIComponent(checklistId)}/members/${encodeURIComponent(memberUserId)}`,
    {
      data: payload,
    }
  );
}

export async function apiRemoveChecklistMember(
  checklistId: string,
  memberUserId: string
): Promise<{ checklist: Checklist }> {
  return request(
    'DELETE',
    `/api/checklists/${encodeURIComponent(checklistId)}/members/${encodeURIComponent(memberUserId)}`
  );
}
