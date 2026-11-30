/**
 * Tests for api.js — API client with mocked fetch.
 * Uses Node built-in test runner (no npm required).
 * Run: node --test src/api.test.mjs
 *
 * We mock global.fetch, localStorage, and crypto.
 */
import { test, before, afterEach } from 'node:test';
import assert from 'node:assert/strict';

// ── Minimal browser environment shims ────────────────────────────────────────
// Provide window.location so import.meta.env works in the module
// (Vite replaces import.meta.env at build; in Node we need to shim it)

// Patch import.meta.env before importing api.js
// We do this by writing a wrapper that substitutes the value
// api.js uses: const API_BASE = import.meta.env?.VITE_API_BASE_URL ?? 'http://localhost:8787/api';
// In Node, import.meta.env is undefined, so it falls back to localhost — perfect.

// Provide crypto shim (Node 22 has globalThis.crypto already)
// Provide localStorage shim
const _store = {};
const localStorageMock = {
  getItem: (k) => _store[k] ?? null,
  setItem: (k, v) => { _store[k] = v; },
  removeItem: (k) => { delete _store[k]; },
  clear: () => { for (const k in _store) delete _store[k]; },
};
global.localStorage = localStorageMock;

// Fetch mock infrastructure
let _fetchMock = null;
global.fetch = (...args) => {
  if (_fetchMock) return _fetchMock(...args);
  throw new Error('fetch not mocked');
};

function mockFetch(fn) { _fetchMock = fn; }
function clearMock() { _fetchMock = null; }

// Helper: build a mock fetch that returns a JSON response
function fetchOk(data, status = 200) {
  return () => Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });
}

function fetchNetworkError(msg = 'Network Error') {
  return () => Promise.reject(new TypeError(msg));
}

function fetchAbort() {
  return (_url, opts) => {
    return new Promise((_resolve, reject) => {
      // Fire immediately so test doesn't hang
      opts?.signal?.addEventListener('abort', () => {
        const e = new DOMException('The operation was aborted.', 'AbortError');
        reject(e);
      });
      // Also reject immediately to simulate a timeout
      const e = new DOMException('The operation was aborted.', 'AbortError');
      e.name = 'AbortError';
      reject(e);
    });
  };
}

// Import AFTER shims
// Use dynamic import to pick up the shims
const { getDeviceId, NetworkError, ApiError, matchJobs, createProfile,
        applyToJob, getApplications, deleteProfile, extractField,
        SAMPLE_JOBS, LLM_MIN_CONFIDENCE } = await import('./api.js');

afterEach(() => {
  clearMock();
  localStorageMock.clear();
});

// ── getDeviceId ───────────────────────────────────────────────────────────────
test('getDeviceId: returns a valid id matching the pattern', () => {
  const id = getDeviceId();
  assert.match(id, /^[A-Za-z0-9_-]{16,64}$/);
});

test('getDeviceId: starts with d_', () => {
  assert.ok(getDeviceId().startsWith('d_'));
});

test('getDeviceId: returns same id on second call (localStorage)', () => {
  const id1 = getDeviceId();
  const id2 = getDeviceId();
  assert.equal(id1, id2);
});

// ── SAMPLE_JOBS ───────────────────────────────────────────────────────────────
test('SAMPLE_JOBS has 10 jobs', () => assert.equal(SAMPLE_JOBS.length, 10));
test('SAMPLE_JOBS all marked is_sample=true', () => {
  assert.ok(SAMPLE_JOBS.every(j => j.is_sample === true));
});
test('SAMPLE_JOBS includes all 5 categories', () => {
  const cats = new Set(SAMPLE_JOBS.map(j => j.category));
  assert.ok(cats.has('security'));
  assert.ok(cats.has('driver'));
  assert.ok(cats.has('cook'));
  assert.ok(cats.has('helper'));
  assert.ok(cats.has('delivery'));
});
test('SAMPLE_JOBS includes Gachibowli', () => {
  assert.ok(SAMPLE_JOBS.some(j => j.area === 'Gachibowli'));
});
test('SAMPLE_JOBS includes LB Nagar', () => {
  assert.ok(SAMPLE_JOBS.some(j => j.area === 'LB Nagar'));
});
test('SAMPLE_JOBS includes Hitech City', () => {
  assert.ok(SAMPLE_JOBS.some(j => j.area === 'Hitech City'));
});

// ── LLM_MIN_CONFIDENCE ───────────────────────────────────────────────────────
test('LLM_MIN_CONFIDENCE is 0.7', () => assert.equal(LLM_MIN_CONFIDENCE, 0.7));

// ── matchJobs success ─────────────────────────────────────────────────────────
test('matchJobs: success returns data array', async () => {
  mockFetch(fetchOk({ ok: true, data: [{ id: '1', title: 'Security Guard', category: 'security', area: 'Gachibowli', salary_monthly: 16000, employer: 'A', is_sample: true }] }));
  const jobs = await matchJobs({ category: 'security', area: 'Gachibowli', limit: 3 });
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].area, 'Gachibowli');
});

// ── matchJobs offline fallback ────────────────────────────────────────────────
test('matchJobs: NetworkError → falls back to SAMPLE_JOBS filtered by category', async () => {
  mockFetch(fetchNetworkError());
  const jobs = await matchJobs({ category: 'security' });
  assert.ok(jobs.length > 0);
  assert.ok(jobs.every(j => j.category === 'security'));
  assert.ok(jobs.every(j => j.is_sample === true));
});

test('matchJobs: 500 response → falls back to SAMPLE_JOBS', async () => {
  mockFetch(fetchOk({ ok: false, error: { code: 'SERVER_ERROR', message: 'oops' } }, 500));
  const jobs = await matchJobs({ category: 'cook' });
  assert.ok(jobs.every(j => j.category === 'cook'));
});

test('matchJobs: 429 response → falls back to SAMPLE_JOBS', async () => {
  mockFetch(fetchOk({ ok: false, error: { code: 'RATE_LIMITED', message: 'slow down' } }, 429));
  const jobs = await matchJobs({ category: 'driver' });
  assert.ok(jobs.every(j => j.category === 'driver'));
});

// ── createProfile ─────────────────────────────────────────────────────────────
test('createProfile: 201 returns profile', async () => {
  const profileData = { id: 'uuid-1', device_id: 'd_test', job_category: 'security', years: 8, area: 'Gachibowli' };
  mockFetch(fetchOk({ ok: true, data: profileData }, 201));
  const result = await createProfile({ device_id: 'd_test', language: 'en', job_category: 'security', years: 8, area: 'Gachibowli' });
  assert.equal(result.id, 'uuid-1');
  assert.equal(result.job_category, 'security');
});

test('createProfile: 400 throws ApiError with VALIDATION_ERROR', async () => {
  mockFetch(fetchOk({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'bad input' } }, 400));
  await assert.rejects(
    () => createProfile({ device_id: 'd_test', language: 'en', job_category: 'security', years: 8, area: 'Gachibowli' }),
    (e) => e instanceof ApiError && e.code === 'VALIDATION_ERROR'
  );
});

// ── applyToJob ────────────────────────────────────────────────────────────────
test('applyToJob: 201 returns application', async () => {
  mockFetch(fetchOk({ ok: true, data: { id: 'app-1', status: 'sent' } }, 201));
  const result = await applyToJob({ profile_id: 'p1', job_id: 'j1' });
  assert.equal(result.status, 'sent');
});

test('applyToJob: 409 ALREADY_APPLIED counts as success', async () => {
  mockFetch(fetchOk({ ok: false, error: { code: 'ALREADY_APPLIED', message: 'dup' } }, 409));
  const result = await applyToJob({ profile_id: 'p1', job_id: 'j1' });
  assert.equal(result.status, 'sent');
});

test('applyToJob: 404 throws ApiError NOT_FOUND', async () => {
  mockFetch(fetchOk({ ok: false, error: { code: 'NOT_FOUND', message: 'not found' } }, 404));
  await assert.rejects(
    () => applyToJob({ profile_id: 'p1', job_id: 'j1' }),
    (e) => e instanceof ApiError && e.code === 'NOT_FOUND'
  );
});

test('applyToJob: network error throws NetworkError', async () => {
  mockFetch(fetchNetworkError('Connection refused'));
  await assert.rejects(
    () => applyToJob({ profile_id: 'p1', job_id: 'j1' }),
    (e) => e instanceof NetworkError
  );
});

// ── getApplications ───────────────────────────────────────────────────────────
test('getApplications: success returns list', async () => {
  mockFetch(fetchOk({ ok: true, data: [{ id: 'a1', status: 'sent', created_at: '2026-01-01', job: { title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 } }] }));
  const result = await getApplications();
  assert.equal(result.length, 1);
  assert.equal(result[0].job.title, 'Security Guard');
});

// ── deleteProfile ─────────────────────────────────────────────────────────────
test('deleteProfile: 200 returns deleted:true', async () => {
  mockFetch(fetchOk({ ok: true, data: { deleted: true } }));
  const result = await deleteProfile('profile-uuid-1');
  assert.equal(result.deleted, true);
});

test('deleteProfile: 404 throws ApiError NOT_FOUND', async () => {
  mockFetch(fetchOk({ ok: false, error: { code: 'NOT_FOUND', message: 'not found' } }, 404));
  await assert.rejects(
    () => deleteProfile('nonexistent-uuid'),
    (e) => e instanceof ApiError && e.code === 'NOT_FOUND'
  );
});

// ── extractField ──────────────────────────────────────────────────────────────
test('extractField: success returns value and confidence', async () => {
  mockFetch(fetchOk({ ok: true, data: { value: 'security', confidence: 0.95 } }));
  const result = await extractField({ language: 'en', step: 'work', transcript: 'security guard' });
  assert.equal(result.value, 'security');
  assert.equal(result.confidence, 0.95);
});

test('extractField: 502 LLM_FAILED throws ApiError', async () => {
  mockFetch(fetchOk({ ok: false, error: { code: 'LLM_FAILED', message: 'no key' } }, 502));
  await assert.rejects(
    () => extractField({ language: 'en', step: 'work', transcript: 'security guard' }),
    (e) => e instanceof ApiError && e.code === 'LLM_FAILED'
  );
});

test('extractField: network timeout throws NetworkError', async () => {
  // Simulate AbortError from the timeout
  mockFetch(() => Promise.reject(Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' })));
  await assert.rejects(
    () => extractField({ language: 'en', step: 'work', transcript: 'x' }),
    (e) => e instanceof NetworkError
  );
});

// ── Error types ───────────────────────────────────────────────────────────────
test('NetworkError is instanceof Error', () => {
  const e = new NetworkError('timeout');
  assert.ok(e instanceof Error);
  assert.equal(e.name, 'NetworkError');
});

test('ApiError carries code and status', () => {
  const e = new ApiError('NOT_FOUND', 'nope', 404);
  assert.equal(e.code, 'NOT_FOUND');
  assert.equal(e.status, 404);
  assert.ok(e instanceof Error);
});
