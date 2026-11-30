#!/usr/bin/env node
/**
 * Hirely end-to-end test suite.
 * Uses Node 22 global fetch — no dependencies.
 * Requires the backend to be running (DATA_MODE=memory is fine).
 *
 * Usage:
 *   node scripts/e2e.mjs
 *   API_BASE_URL=http://localhost:8787/api node scripts/e2e.mjs
 */

const BASE = process.env.API_BASE_URL ?? 'http://localhost:8787/api';

let passed = 0;
let failed = 0;

function pass(name) {
  console.log(`  PASS  ${name}`);
  passed++;
}

function fail(name, detail) {
  console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  failed++;
}

async function req(method, path, body, headers = {}) {
  const url = `${BASE}${path}`;
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  let json;
  try { json = await res.json(); } catch { json = null; }
  return { status: res.status, json };
}

// ---- device IDs ----
// Generate a valid device_id  ("d_" + 22 URL-safe chars = 24 chars total, matches ^[A-Za-z0-9_-]{16,64}$)
function makeDeviceId(seed) {
  // Simple deterministic id for testing (not crypto-random but valid pattern)
  return `d_e2etest${seed}abcdefghij`.slice(0, 24);
}

const DEVICE_A = makeDeviceId('aaa0001');
const DEVICE_B = makeDeviceId('bbb0002');  // wrong device

console.log(`\nHirely E2E Tests  →  ${BASE}\n`);

// -------------------------------------------------------------------------
// 1. Health check
// -------------------------------------------------------------------------
try {
  const { status, json } = await req('GET', '/health');
  if (status === 200 && json?.ok === true && json?.data?.status === 'up') {
    pass('GET /health → { status: "up" }');
  } else {
    fail('GET /health', `status=${status} body=${JSON.stringify(json)}`);
  }
} catch (e) {
  fail('GET /health', e.message);
}

// -------------------------------------------------------------------------
// 2. Create profile
// -------------------------------------------------------------------------
let profileId = null;
try {
  const { status, json } = await req('POST', '/profiles', {
    device_id: DEVICE_A,
    language: 'en',
    job_category: 'security',
    years: 8,
    area: 'Gachibowli',
  }, { 'x-device-id': DEVICE_A });

  if (status === 201 && json?.ok === true && json?.data?.id) {
    profileId = json.data.id;
    pass(`POST /profiles → 201, id=${profileId.slice(0, 8)}…`);
  } else {
    fail('POST /profiles', `status=${status} body=${JSON.stringify(json)}`);
  }
} catch (e) {
  fail('POST /profiles', e.message);
}

// -------------------------------------------------------------------------
// 3. Match jobs — exact area first
// -------------------------------------------------------------------------
let jobId = null;
try {
  const { status, json } = await req('GET', '/jobs/match?category=security&area=Gachibowli&limit=3');
  if (status === 200 && json?.ok === true && Array.isArray(json.data) && json.data.length > 0) {
    const first = json.data[0];
    if (first.area === 'Gachibowli') {
      jobId = first.id;
      pass(`GET /jobs/match → first job area=Gachibowli (id=${jobId.slice(0,8)}…)`);
    } else {
      fail('GET /jobs/match exact area', `first area was "${first.area}" expected "Gachibowli"`);
      jobId = first.id;
    }
  } else {
    fail('GET /jobs/match', `status=${status} body=${JSON.stringify(json)}`);
  }
} catch (e) {
  fail('GET /jobs/match', e.message);
}

// -------------------------------------------------------------------------
// 4. Apply to job
// -------------------------------------------------------------------------
let applicationId = null;
if (profileId && jobId) {
  try {
    const { status, json } = await req('POST', '/applications', {
      profile_id: profileId,
      job_id: jobId,
    }, { 'x-device-id': DEVICE_A });

    if (status === 201 && json?.ok === true && json?.data?.status === 'sent') {
      applicationId = json.data.id;
      pass(`POST /applications → 201 status=sent`);
    } else {
      fail('POST /applications', `status=${status} body=${JSON.stringify(json)}`);
    }
  } catch (e) {
    fail('POST /applications', e.message);
  }
} else {
  fail('POST /applications', 'skipped — no profileId or jobId from previous steps');
}

// -------------------------------------------------------------------------
// 5. Duplicate apply → 409
// -------------------------------------------------------------------------
if (profileId && jobId) {
  try {
    const { status, json } = await req('POST', '/applications', {
      profile_id: profileId,
      job_id: jobId,
    }, { 'x-device-id': DEVICE_A });

    if (status === 409 && json?.error?.code === 'ALREADY_APPLIED') {
      pass('POST /applications duplicate → 409 ALREADY_APPLIED');
    } else {
      fail('POST /applications duplicate', `status=${status} code=${json?.error?.code}`);
    }
  } catch (e) {
    fail('POST /applications duplicate', e.message);
  }
} else {
  fail('POST /applications duplicate', 'skipped');
}

// -------------------------------------------------------------------------
// 6. List applications
// -------------------------------------------------------------------------
try {
  const { status, json } = await req('GET', '/applications', undefined, { 'x-device-id': DEVICE_A });
  if (status === 200 && json?.ok === true && Array.isArray(json.data) && json.data.length > 0) {
    const app = json.data[0];
    if (app.id && app.status && app.created_at && app.job?.title && app.job?.area && app.job?.salary_monthly) {
      pass('GET /applications → correct shape');
    } else {
      fail('GET /applications', `unexpected shape: ${JSON.stringify(app)}`);
    }
  } else {
    fail('GET /applications', `status=${status} body=${JSON.stringify(json)}`);
  }
} catch (e) {
  fail('GET /applications', e.message);
}

// -------------------------------------------------------------------------
// 7. Delete with wrong device → 404
// -------------------------------------------------------------------------
if (profileId) {
  try {
    const { status, json } = await req('DELETE', `/profiles/${profileId}`, undefined, { 'x-device-id': DEVICE_B });
    if (status === 404 && json?.error?.code === 'NOT_FOUND') {
      pass('DELETE /profiles/:id wrong device → 404 NOT_FOUND');
    } else {
      fail('DELETE /profiles/:id wrong device', `status=${status} code=${json?.error?.code}`);
    }
  } catch (e) {
    fail('DELETE /profiles/:id wrong device', e.message);
  }
} else {
  fail('DELETE /profiles/:id wrong device', 'skipped — no profileId');
}

// -------------------------------------------------------------------------
// 8. Delete with correct device → 200
// -------------------------------------------------------------------------
if (profileId) {
  try {
    const { status, json } = await req('DELETE', `/profiles/${profileId}`, undefined, { 'x-device-id': DEVICE_A });
    if (status === 200 && json?.ok === true && json?.data?.deleted === true) {
      pass('DELETE /profiles/:id correct device → 200 { deleted: true }');
    } else {
      fail('DELETE /profiles/:id correct device', `status=${status} body=${JSON.stringify(json)}`);
    }
  } catch (e) {
    fail('DELETE /profiles/:id correct device', e.message);
  }
} else {
  fail('DELETE /profiles/:id correct device', 'skipped — no profileId');
}

// -------------------------------------------------------------------------
// 9. POST /profile/extract — returns 502 (no key) or valid value
// -------------------------------------------------------------------------
try {
  const { status, json } = await req('POST', '/profile/extract', {
    language: 'en',
    step: 'work',
    transcript: 'I want to work as a security guard',
  });

  if (status === 502 && json?.error?.code === 'LLM_FAILED') {
    pass('POST /profile/extract → 502 LLM_FAILED (no Gemini key configured — expected)');
  } else if (status === 200 && json?.ok === true && json?.data?.confidence !== undefined) {
    pass(`POST /profile/extract → 200 value="${json.data.value}" confidence=${json.data.confidence}`);
  } else {
    fail('POST /profile/extract', `status=${status} body=${JSON.stringify(json)}`);
  }
} catch (e) {
  fail('POST /profile/extract', e.message);
}

// -------------------------------------------------------------------------
// Summary
// -------------------------------------------------------------------------
console.log(`\n${'─'.repeat(48)}`);
console.log(`  ${passed} passed, ${failed} failed`);
console.log(`${'─'.repeat(48)}\n`);

process.exit(failed > 0 ? 1 : 0);
