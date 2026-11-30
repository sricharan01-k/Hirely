// Hirely API Client
// Plain JS module — no TypeScript, no bundler-specific syntax except import.meta.env
// Base URL: Vite injects VITE_API_BASE_URL at build time; falls back to localhost for dev

const API_BASE = import.meta.env?.VITE_API_BASE_URL ?? 'http://localhost:8787/api';
const TIMEOUT_EXTRACT = 4500;
const TIMEOUT_DEFAULT = 6000;
export const LLM_MIN_CONFIDENCE = 0.7;

// Canonical sample jobs for offline fallback
export const SAMPLE_JOBS = [
  { id: 'sample-1', title: 'Security Guard', category: 'security', area: 'Gachibowli', salary_monthly: 16000, employer: 'Sample Employer A', is_sample: true },
  { id: 'sample-2', title: 'Security Guard', category: 'security', area: 'Madhapur', salary_monthly: 15000, employer: 'Sample Employer B', is_sample: true },
  { id: 'sample-3', title: 'Driver', category: 'driver', area: 'Kukatpally', salary_monthly: 18000, employer: 'Sample Employer C', is_sample: true },
  { id: 'sample-4', title: 'Driver', category: 'driver', area: 'Secunderabad', salary_monthly: 20000, employer: 'Sample Employer D', is_sample: true },
  { id: 'sample-5', title: 'Cook', category: 'cook', area: 'Ameerpet', salary_monthly: 14000, employer: 'Sample Employer E', is_sample: true },
  { id: 'sample-6', title: 'Cook', category: 'cook', area: 'Hitech City', salary_monthly: 16000, employer: 'Sample Employer F', is_sample: true },
  { id: 'sample-7', title: 'Helper', category: 'helper', area: 'Uppal', salary_monthly: 12000, employer: 'Sample Employer G', is_sample: true },
  { id: 'sample-8', title: 'Helper', category: 'helper', area: 'LB Nagar', salary_monthly: 12500, employer: 'Sample Employer H', is_sample: true },
  { id: 'sample-9', title: 'Delivery Rider', category: 'delivery', area: 'Madhapur', salary_monthly: 17000, employer: 'Sample Employer I', is_sample: true },
  { id: 'sample-10', title: 'Delivery Rider', category: 'delivery', area: 'Kukatpally', salary_monthly: 16500, employer: 'Sample Employer J', is_sample: true },
];

// --- Device ID ---
function generateDeviceId() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return 'd_' + btoa(String.fromCharCode(...arr)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '').slice(0, 22);
}

export function getDeviceId() {
  const DEVICE_KEY = 'hirely_device_id';
  const PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id || !PATTERN.test(id)) {
    id = generateDeviceId();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

// --- Errors ---
export class NetworkError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

// --- Core fetch with timeout ---
async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } catch (err) {
    if (err.name === 'AbortError') throw new NetworkError('Request timed out');
    throw new NetworkError(err.message ?? 'Network error');
  } finally {
    clearTimeout(timer);
  }
}

async function request(path, options = {}, timeoutMs = TIMEOUT_DEFAULT) {
  const deviceId = getDeviceId();
  const headers = { 'Content-Type': 'application/json', 'x-device-id': deviceId, ...options.headers };
  const res = await fetchWithTimeout(`${API_BASE}${path}`, { ...options, headers }, timeoutMs);
  const json = await res.json();
  if (!json.ok) {
    throw new ApiError(json.error?.code, json.error?.message, res.status);
  }
  return json.data;
}

// --- API methods ---
export async function extractField({ language, step, transcript }) {
  return request('/profile/extract', {
    method: 'POST',
    body: JSON.stringify({ language, step, transcript })
  }, TIMEOUT_EXTRACT);
}

export async function createProfile({ device_id, language, job_category, years, area }) {
  return request('/profiles', {
    method: 'POST',
    body: JSON.stringify({ device_id, language, job_category, years, area })
  });
}

export async function matchJobs({ category, area, limit = 10 }) {
  const params = new URLSearchParams({ category });
  if (area) params.set('area', area);
  params.set('limit', String(limit));
  try {
    return await request(`/jobs/match?${params}`);
  } catch (err) {
    // Offline fallback: return sample jobs filtered by category
    if (err instanceof NetworkError || (err instanceof ApiError && (err.status >= 500 || err.status === 429))) {
      return SAMPLE_JOBS.filter(j => j.category === category);
    }
    throw err;
  }
}

export async function applyToJob({ profile_id, job_id }) {
  try {
    return await request('/applications', {
      method: 'POST',
      body: JSON.stringify({ profile_id, job_id })
    });
  } catch (err) {
    // 409 ALREADY_APPLIED counts as success on retry
    if (err instanceof ApiError && err.code === 'ALREADY_APPLIED') {
      return { id: null, status: 'sent' };
    }
    throw err;
  }
}

export async function getApplications() {
  return request('/applications');
}

export async function deleteProfile(profileId) {
  return request(`/profiles/${profileId}`, { method: 'DELETE' });
}

// Background retry queue for failed application POSTs
const retryQueue = [];
export function queueApplicationRetry(profile_id, job_id) {
  retryQueue.push({ profile_id, job_id, attempts: 0 });
}

export async function flushRetryQueue() {
  const MAX_ATTEMPTS = 3;
  const pending = retryQueue.splice(0);
  for (const item of pending) {
    if (item.attempts >= MAX_ATTEMPTS) continue;
    item.attempts++;
    try {
      await applyToJob({ profile_id: item.profile_id, job_id: item.job_id });
    } catch {
      if (item.attempts < MAX_ATTEMPTS) retryQueue.push(item);
    }
  }
}
