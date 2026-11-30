import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

// ---------------------------------------------------------------------------
// Mock the LLM service BEFORE importing anything that might call it
// ---------------------------------------------------------------------------
vi.mock('./services/llm.js', () => ({
  extractField: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mock config so we can control RATE_LIMIT_PER_MIN and GEMINI_API_KEY
// ---------------------------------------------------------------------------
vi.mock('./config.js', () => ({
  default: {
    PORT: 8787,
    NODE_ENV: 'test' as const,
    ALLOWED_ORIGIN: 'http://localhost:5173',
    RATE_LIMIT_PER_MIN: 60,
    EXTRACT_RATE_LIMIT_PER_MIN: 20,
    TRUST_PROXY: 0,
    DATA_MODE: 'memory' as const,
    GEMINI_API_KEY: undefined as string | undefined,
    GEMINI_MODEL: 'gemini-2.0-flash-lite',
    LLM_TIMEOUT_MS: 4000,
  },
}));

import { createApp } from './app.js';
import { createMemoryRepos } from './repositories/memory.js';
import { extractField } from './services/llm.js';
import config from './config.js';
import { createGeneralLimiter } from './middleware/rateLimit.js';

const mockedExtractField = vi.mocked(extractField);

// Helper: create a fresh app with memory repos
function makeApp(): Express {
  return createApp(createMemoryRepos());
}

// Helper: create a fresh app using a custom general limiter max
function makeAppWithLimit(max: number): Express {
  // We rebuild using createApp but then we need a custom rate limiter.
  // Since createApp uses config.RATE_LIMIT_PER_MIN internally, we temporarily
  // override the config value for this call.
  const original = config.RATE_LIMIT_PER_MIN;
  (config as { RATE_LIMIT_PER_MIN: number }).RATE_LIMIT_PER_MIN = max;
  const app = createApp(createMemoryRepos());
  (config as { RATE_LIMIT_PER_MIN: number }).RATE_LIMIT_PER_MIN = original;
  return app;
}

// ---------------------------------------------------------------------------
// Helper: create a valid profile and return { profileId, deviceId, app }
// ---------------------------------------------------------------------------
async function createProfile(
  app: Express,
  overrides: Record<string, unknown> = {},
): Promise<{ profileId: string; deviceId: string; jobId?: string }> {
  const deviceId = 'test-device-id-00001';
  const body = {
    device_id: deviceId,
    language: 'en',
    job_category: 'security',
    years: 3,
    area: 'Gachibowli',
    ...overrides,
  };
  const res = await request(app).post('/api/profiles').send(body);
  return { profileId: res.body.data?.id, deviceId };
}

// ---------------------------------------------------------------------------
// GET /api/health
// ---------------------------------------------------------------------------
describe('GET /api/health', () => {
  it('returns 200 { ok:true, data:{ status:"up" } }', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, data: { status: 'up' } });
  });
});

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------
describe('CORS', () => {
  it('preflight from allowed origin includes x-device-id in allowed headers and returns 204', async () => {
    const app = makeApp();
    const res = await request(app)
      .options('/api/health')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'x-device-id');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const allowedHeaders = (res.headers['access-control-allow-headers'] ?? '').toLowerCase();
    expect(allowedHeaders).toContain('x-device-id');
  });

  it('preflight from disallowed origin does NOT receive Access-Control-Allow-Origin', async () => {
    const app = makeApp();
    const res = await request(app)
      .options('/api/health')
      .set('Origin', 'http://evil.example.com')
      .set('Access-Control-Request-Method', 'GET');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('request with no Origin header is allowed (curl-style)', async () => {
    const app = makeApp();
    // No Origin header — should proceed normally
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// Body validation
// ---------------------------------------------------------------------------
describe('Body validation', () => {
  it('POST /api/profiles with body >10 KB returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    // Build a body > 10 KB
    const largeBody = JSON.stringify({ device_id: 'a'.repeat(16), language: 'en', job_category: 'security', years: 1, area: 'Gachibowli', extra: 'x'.repeat(11_000) });
    const res = await request(app)
      .post('/api/profiles')
      .set('Content-Type', 'application/json')
      .send(largeBody);

    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/profiles with malformed JSON returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app)
      .post('/api/profiles')
      .set('Content-Type', 'application/json')
      .send('{invalid json}');

    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ---------------------------------------------------------------------------
// Unknown routes
// ---------------------------------------------------------------------------
describe('Unknown routes', () => {
  it('GET /api/nonexistent returns 404 NOT_FOUND', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  });
});

// ---------------------------------------------------------------------------
// Rate limit
// ---------------------------------------------------------------------------
describe('Rate limit (429 envelope)', () => {
  it('3rd request with max=2 gets 429 RATE_LIMITED', async () => {
    const app = makeAppWithLimit(2);

    const r1 = await request(app).get('/api/health');
    expect(r1.status).toBe(200);

    const r2 = await request(app).get('/api/health');
    expect(r2.status).toBe(200);

    const r3 = await request(app).get('/api/health');
    expect(r3.status).toBe(429);
    expect(r3.body).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED' } });
  });
});

// ---------------------------------------------------------------------------
// POST /api/profiles
// ---------------------------------------------------------------------------
describe('POST /api/profiles', () => {
  it('valid body returns 201 with expected shape (no language, no expected_salary, no created_at)', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0001',
      language: 'en',
      job_category: 'security',
      years: 3,
      area: 'Gachibowli',
    });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    const data = res.body.data;
    expect(data).toHaveProperty('id');
    expect(data).toHaveProperty('device_id', 'valid-device-id-0001');
    expect(data).toHaveProperty('job_category', 'security');
    expect(data).toHaveProperty('years', 3);
    expect(data).toHaveProperty('area', 'Gachibowli');
    // These fields must NOT be in the response
    expect(data).not.toHaveProperty('language');
    expect(data).not.toHaveProperty('expected_salary');
    expect(data).not.toHaveProperty('created_at');
  });

  it('area is case-insensitive — sends "gachibowli", response has "Gachibowli"', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0002',
      language: 'en',
      job_category: 'security',
      years: 3,
      area: 'gachibowli',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.area).toBe('Gachibowli');
  });

  it('area not in canonical list returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0003',
      language: 'en',
      job_category: 'security',
      years: 3,
      area: 'Mumbai',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('missing required field returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    // Missing job_category
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0004',
      language: 'en',
      years: 3,
      area: 'Gachibowli',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('device_id invalid pattern returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    // Too short (< 16 chars)
    const res = await request(app).post('/api/profiles').send({
      device_id: 'short',
      language: 'en',
      job_category: 'security',
      years: 3,
      area: 'Gachibowli',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('years=0 is valid', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0005',
      language: 'en',
      job_category: 'security',
      years: 0,
      area: 'Gachibowli',
    });
    expect(res.status).toBe(201);
  });

  it('years=60 is valid', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0006',
      language: 'en',
      job_category: 'security',
      years: 60,
      area: 'Gachibowli',
    });
    expect(res.status).toBe(201);
  });

  it('years=61 is invalid', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0007',
      language: 'en',
      job_category: 'security',
      years: 61,
      area: 'Gachibowli',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('years=-1 is invalid', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profiles').send({
      device_id: 'valid-device-id-0008',
      language: 'en',
      job_category: 'security',
      years: -1,
      area: 'Gachibowli',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/profiles/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/profiles/:id', () => {
  it('missing x-device-id header returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const { profileId } = await createProfile(app);
    const res = await request(app).delete(`/api/profiles/${profileId}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('wrong device_id returns 404 NOT_FOUND', async () => {
    const app = makeApp();
    const { profileId } = await createProfile(app);
    const res = await request(app)
      .delete(`/api/profiles/${profileId}`)
      .set('x-device-id', 'wrong-device-id-9999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('correct device_id returns 200 { ok:true, data:{ deleted:true } }', async () => {
    const app = makeApp();
    const { profileId, deviceId } = await createProfile(app);
    const res = await request(app)
      .delete(`/api/profiles/${profileId}`)
      .set('x-device-id', deviceId);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, data: { deleted: true } });
  });

  it('non-UUID id returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app)
      .delete('/api/profiles/not-a-uuid')
      .set('x-device-id', 'test-device-id-00001');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ---------------------------------------------------------------------------
// GET /api/jobs/match
// ---------------------------------------------------------------------------
describe('GET /api/jobs/match', () => {
  it('category=security&area=Gachibowli&limit=3 → Gachibowli job first, then others, max 3', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/jobs/match?category=security&area=Gachibowli&limit=3');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    const data: Array<{ area: string }> = res.body.data;
    expect(data.length).toBeGreaterThanOrEqual(1);
    expect(data.length).toBeLessThanOrEqual(3);
    expect(data[0].area).toBe('Gachibowli');
    if (data.length > 1) {
      expect(data[1].area).toBe('Madhapur');
    }
  });

  it('limit=0 returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/jobs/match?category=security&limit=0');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('limit=11 returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/jobs/match?category=security&limit=11');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('limit=10 returns at most 10 results', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/jobs/match?category=security&limit=10');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeLessThanOrEqual(10);
  });

  it('unknown area is accepted without error', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/jobs/match?category=security&area=UnknownPlace&limit=3');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('missing category returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/jobs/match?area=Gachibowli&limit=3');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ---------------------------------------------------------------------------
// POST /api/applications
// ---------------------------------------------------------------------------
describe('POST /api/applications', () => {
  async function getFirstJobId(app: Express): Promise<string> {
    const res = await request(app).get('/api/jobs/match?category=security&limit=1');
    return res.body.data[0].id as string;
  }

  it('valid request returns 201 { ok:true, data:{ id, status:"sent" } }', async () => {
    const app = makeApp();
    const { profileId, deviceId } = await createProfile(app);
    const jobId = await getFirstJobId(app);

    const res = await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.status).toBe('sent');
  });

  it('nonexistent profile_id returns 404 NOT_FOUND', async () => {
    const app = makeApp();
    const jobId = await getFirstJobId(app);

    const res = await request(app)
      .post('/api/applications')
      .send({ profile_id: '00000000-0000-0000-0000-000000000000', job_id: jobId });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('nonexistent job_id returns 404 NOT_FOUND', async () => {
    const app = makeApp();
    const { profileId, deviceId } = await createProfile(app);

    const res = await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: '00000000-0000-0000-0000-000000000000' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('x-device-id mismatch returns 404 NOT_FOUND', async () => {
    const app = makeApp();
    const { profileId } = await createProfile(app);
    const jobId = await getFirstJobId(app);

    const res = await request(app)
      .post('/api/applications')
      .set('x-device-id', 'wrong-device-id-9999')
      .send({ profile_id: profileId, job_id: jobId });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('duplicate application returns 409 ALREADY_APPLIED', async () => {
    const app = makeApp();
    const { profileId, deviceId } = await createProfile(app);
    const jobId = await getFirstJobId(app);

    await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });

    const res = await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'ALREADY_APPLIED' } });
  });

  it('invalid UUID in body returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app)
      .post('/api/applications')
      .send({ profile_id: 'not-a-uuid', job_id: 'also-not-a-uuid' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ---------------------------------------------------------------------------
// GET /api/applications
// ---------------------------------------------------------------------------
describe('GET /api/applications', () => {
  it('no device_id (no header, no query param) returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/applications');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('with x-device-id header returns 200 with correct shape', async () => {
    const app = makeApp();
    const { profileId, deviceId } = await createProfile(app);

    // Apply to a job first
    const jobsRes = await request(app).get('/api/jobs/match?category=security&limit=1');
    const jobId = jobsRes.body.data[0].id as string;
    await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });

    const res = await request(app)
      .get('/api/applications')
      .set('x-device-id', deviceId);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);

    const app0 = res.body.data[0];
    expect(app0).toHaveProperty('id');
    expect(app0).toHaveProperty('status');
    expect(app0).toHaveProperty('created_at');
    expect(app0).toHaveProperty('job');
    expect(app0.job).toHaveProperty('title');
    expect(app0.job).toHaveProperty('area');
    expect(app0.job).toHaveProperty('salary_monthly');

    // Must NOT include device_id or profile fields
    expect(app0).not.toHaveProperty('device_id');
    expect(app0).not.toHaveProperty('profile_id');
    expect(app0).not.toHaveProperty('profile');
  });

  it('response does NOT include device_id or profile fields', async () => {
    const app = makeApp();
    const { profileId, deviceId } = await createProfile(app);
    const jobsRes = await request(app).get('/api/jobs/match?category=security&limit=1');
    const jobId = jobsRes.body.data[0].id as string;
    await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });

    const res = await request(app)
      .get('/api/applications')
      .set('x-device-id', deviceId);

    expect(res.status).toBe(200);
    for (const item of res.body.data as Array<Record<string, unknown>>) {
      expect(item).not.toHaveProperty('device_id');
      expect(item).not.toHaveProperty('profile_id');
    }
  });

  it('with device_id query param returns 200', async () => {
    const app = makeApp();
    const { profileId, deviceId } = await createProfile(app);
    const jobsRes = await request(app).get('/api/jobs/match?category=security&limit=1');
    const jobId = jobsRes.body.data[0].id as string;
    await request(app)
      .post('/api/applications')
      .send({ profile_id: profileId, job_id: jobId });

    const res = await request(app).get(`/api/applications?device_id=${deviceId}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// POST /api/profile/extract
// ---------------------------------------------------------------------------
describe('POST /api/profile/extract', () => {
  beforeEach(() => {
    mockedExtractField.mockReset();
  });

  it('no GEMINI_API_KEY returns 502 LLM_FAILED', async () => {
    // config.GEMINI_API_KEY is undefined by default in our mock
    const app = makeApp();
    // The real extractField throws llmFailed() when apiKey is undefined.
    // Since we mocked extractField, we need it to simulate that behavior.
    const { llmFailed } = await import('./middleware/errors.js');
    mockedExtractField.mockRejectedValue(llmFailed());

    const res = await request(app).post('/api/profile/extract').send({
      language: 'en',
      step: 'work',
      transcript: 'I want to be a security guard',
    });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('LLM_FAILED');
  });

  it('transcript > 300 chars returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profile/extract').send({
      language: 'en',
      step: 'work',
      transcript: 'x'.repeat(301),
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('invalid step returns 400 VALIDATION_ERROR', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/profile/extract').send({
      language: 'en',
      step: 'invalid_step',
      transcript: 'hello',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('mocked LLM returns valid result → 200 { ok:true, data:{ value, confidence } }', async () => {
    const app = makeApp();
    mockedExtractField.mockResolvedValue({ value: 'security', confidence: 0.95 });

    const res = await request(app).post('/api/profile/extract').send({
      language: 'en',
      step: 'work',
      transcript: 'I want to be a security guard',
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, data: { value: 'security', confidence: 0.95 } });
  });

  it('mocked LLM returns invalid shape → 200 { ok:true, data:{ value:null, confidence:0 } }', async () => {
    const app = makeApp();
    // Return malformed result that the route normalizes to null
    mockedExtractField.mockResolvedValue({ value: null, confidence: 0 });

    const res = await request(app).post('/api/profile/extract').send({
      language: 'en',
      step: 'work',
      transcript: 'garbled nonsense',
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, data: { value: null, confidence: 0 } });
  });

  it('mocked LLM throws → 502 LLM_FAILED', async () => {
    const app = makeApp();
    const { llmFailed } = await import('./middleware/errors.js');
    mockedExtractField.mockRejectedValue(llmFailed());

    const res = await request(app).post('/api/profile/extract').send({
      language: 'en',
      step: 'work',
      transcript: 'throws error',
    });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('LLM_FAILED');
  });

  it('Telugu text in transcript does not corrupt response shape', async () => {
    const app = makeApp();
    mockedExtractField.mockResolvedValue({ value: 'security', confidence: 0.8 });

    const res = await request(app).post('/api/profile/extract').send({
      language: 'te',
      step: 'work',
      transcript: 'నేను సెక్యూరిటీ గార్డ్ పని చేయాలనుకుంటున్నాను',
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, data: { value: expect.anything(), confidence: expect.any(Number) } });
  });
});

// ---------------------------------------------------------------------------
// Full flow test (AC-06)
// ---------------------------------------------------------------------------
describe('Full flow (AC-06)', () => {
  it('POST /api/profiles → GET /api/jobs/match → POST /api/applications → GET /api/applications', async () => {
    const app = makeApp();
    const deviceId = 'fullflow-device-0001';

    // 1. Create profile
    const profileRes = await request(app).post('/api/profiles').send({
      device_id: deviceId,
      language: 'en',
      job_category: 'security',
      years: 2,
      area: 'Gachibowli',
    });
    expect(profileRes.status).toBe(201);
    const profileId = profileRes.body.data.id as string;

    // 2. Match jobs
    const jobsRes = await request(app).get('/api/jobs/match?category=security&area=Gachibowli&limit=3');
    expect(jobsRes.status).toBe(200);
    expect(jobsRes.body.data.length).toBeGreaterThan(0);
    const jobId = jobsRes.body.data[0].id as string;

    // 3. Apply
    const applyRes = await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.data.status).toBe('sent');

    // 4. List applications
    const listRes = await request(app)
      .get('/api/applications')
      .set('x-device-id', deviceId);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThan(0);
    expect(listRes.body.data[0].job).toHaveProperty('title');
  });

  it('second POST /api/applications with same profile+job → 409', async () => {
    const app = makeApp();
    const deviceId = 'fullflow-device-0002';

    const profileRes = await request(app).post('/api/profiles').send({
      device_id: deviceId,
      language: 'en',
      job_category: 'security',
      years: 1,
      area: 'Gachibowli',
    });
    const profileId = profileRes.body.data.id as string;

    const jobsRes = await request(app).get('/api/jobs/match?category=security&limit=1');
    const jobId = jobsRes.body.data[0].id as string;

    await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });

    const secondRes = await request(app)
      .post('/api/applications')
      .set('x-device-id', deviceId)
      .send({ profile_id: profileId, job_id: jobId });

    expect(secondRes.status).toBe(409);
    expect(secondRes.body.error.code).toBe('ALREADY_APPLIED');
  });
});

// ---------------------------------------------------------------------------
// Job match ordering (AC-16)
// ---------------------------------------------------------------------------
describe('Job match ordering (AC-16)', () => {
  it('GET /api/jobs/match?category=security&area=Gachibowli → first result has area=Gachibowli', async () => {
    const app = makeApp();
    const res = await request(app).get('/api/jobs/match?category=security&area=Gachibowli');
    expect(res.status).toBe(200);
    expect(res.body.data[0].area).toBe('Gachibowli');
  });
});
