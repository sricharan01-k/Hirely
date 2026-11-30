/**
 * check-env.ts — Hirely backend environment validator.
 *
 * Prints PASS / WARN / FAIL per check.
 * Never prints secret values — only classifications.
 * Exits non-zero if any FAIL.
 *
 * Usage:  tsx scripts/check-env.ts
 */

import 'dotenv/config';

let exitCode = 0;

function pass(label: string): void {
  console.log(`PASS  ${label}`);
}

function warn(label: string, reason: string): void {
  console.warn(`WARN  ${label}: ${reason}`);
}

function fail(label: string, reason: string): void {
  console.error(`FAIL  ${label}: ${reason}`);
  exitCode = 1;
}

// ---------------------------------------------------------------------------
// 1. PORT
// ---------------------------------------------------------------------------
const port = process.env.PORT ?? '8787';
const portNum = parseInt(port, 10);
if (!isNaN(portNum) && portNum > 0 && portNum < 65536) {
  pass(`PORT=${portNum}`);
} else {
  fail('PORT', `"${port}" is not a valid port number`);
}

// ---------------------------------------------------------------------------
// 2. NODE_ENV
// ---------------------------------------------------------------------------
const nodeEnv = process.env.NODE_ENV ?? 'development';
if (['development', 'test', 'production'].includes(nodeEnv)) {
  pass(`NODE_ENV=${nodeEnv}`);
} else {
  warn('NODE_ENV', `"${nodeEnv}" is not one of development|test|production`);
}

// ---------------------------------------------------------------------------
// 3. DATA_MODE
// ---------------------------------------------------------------------------
const dataMode = process.env.DATA_MODE ?? 'memory';
if (!['memory', 'supabase'].includes(dataMode)) {
  fail('DATA_MODE', `must be "memory" or "supabase", got "${dataMode}"`);
} else {
  pass(`DATA_MODE=${dataMode}`);
}

if (dataMode === 'memory' && nodeEnv === 'production') {
  fail('DATA_MODE', 'memory mode is not allowed in production');
}

// ---------------------------------------------------------------------------
// 4. ALLOWED_ORIGIN
// ---------------------------------------------------------------------------
const allowedOrigin = process.env.ALLOWED_ORIGIN ?? '';
if (allowedOrigin.trim()) {
  pass(`ALLOWED_ORIGIN (${allowedOrigin.split(',').length} origin(s))`);
} else {
  warn('ALLOWED_ORIGIN', 'not set — CORS will block all browser requests');
}

// ---------------------------------------------------------------------------
// 5. SUPABASE_URL
// ---------------------------------------------------------------------------
const supabaseUrl = process.env.SUPABASE_URL ?? '';
const SUPABASE_URL_RE = /^https:\/\/[a-z0-9-]+\.supabase\.co$/;
if (dataMode === 'supabase') {
  if (!supabaseUrl) {
    fail('SUPABASE_URL', 'required when DATA_MODE=supabase but not set');
  } else if (!SUPABASE_URL_RE.test(supabaseUrl)) {
    fail('SUPABASE_URL', 'must match https://[project].supabase.co — check for trailing slashes or wrong format');
  } else {
    pass('SUPABASE_URL (matches https://[project].supabase.co)');
  }
} else if (supabaseUrl && !SUPABASE_URL_RE.test(supabaseUrl)) {
  warn('SUPABASE_URL', 'set but does not match expected format');
}

// ---------------------------------------------------------------------------
// 6. SUPABASE_SERVICE_ROLE_KEY
// ---------------------------------------------------------------------------
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

function classifySupabaseKey(key: string): { label: string; valid: boolean; reason?: string } {
  if (!key) return { label: 'not set', valid: false, reason: 'key is empty' };

  if (key.startsWith('sb_secret_')) {
    return { label: 'new-style secret key (sb_secret_…)', valid: true };
  }
  if (key.startsWith('sb_publishable_')) {
    return { label: 'public/publishable key (sb_publishable_…)', valid: false, reason: 'this is the PUBLIC key — it cannot bypass RLS. Use the service_role key.' };
  }
  if (key.startsWith('eyJ')) {
    // Decode the payload (middle part of the JWT) without verifying the signature
    try {
      const parts = key.split('.');
      if (parts.length !== 3) throw new Error('not a 3-part JWT');
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: string };
      const role = payload.role ?? '(none)';
      if (role === 'service_role') {
        return { label: `legacy JWT, role=service_role`, valid: true };
      } else if (role === 'anon') {
        return {
          label: `legacy JWT, role=anon`,
          valid: false,
          reason: `role is "anon" — this is the PUBLIC anon key. Use the service_role key instead (inserts will be blocked by RLS).`,
        };
      } else {
        return { label: `legacy JWT, role=${role}`, valid: false, reason: `unexpected role "${role}"` };
      }
    } catch {
      return { label: 'JWT (could not decode payload)', valid: false, reason: 'malformed JWT' };
    }
  }
  return { label: 'unknown format', valid: false, reason: 'does not start with sb_secret_ or eyJ' };
}

if (dataMode === 'supabase') {
  if (!supabaseKey) {
    fail('SUPABASE_SERVICE_ROLE_KEY', 'required when DATA_MODE=supabase but not set');
  } else {
    const { label, valid, reason } = classifySupabaseKey(supabaseKey);
    if (valid) {
      pass(`SUPABASE_SERVICE_ROLE_KEY (classified as: ${label})`);
    } else {
      fail(`SUPABASE_SERVICE_ROLE_KEY (classified as: ${label})`, reason ?? 'invalid key');
    }
  }
} else if (supabaseKey) {
  const { label, valid, reason } = classifySupabaseKey(supabaseKey);
  if (valid) {
    pass(`SUPABASE_SERVICE_ROLE_KEY (classified as: ${label}, DATA_MODE=memory so not used)`);
  } else {
    warn(`SUPABASE_SERVICE_ROLE_KEY (classified as: ${label})`, reason ?? 'check key format before switching to supabase mode');
  }
}

// ---------------------------------------------------------------------------
// 7. GEMINI_API_KEY
// ---------------------------------------------------------------------------
const geminiKey = process.env.GEMINI_API_KEY ?? '';
if (geminiKey) {
  if (geminiKey.startsWith('AIza')) {
    pass('GEMINI_API_KEY (starts with AIza — format looks correct)');
  } else {
    warn('GEMINI_API_KEY', 'set but does not start with "AIza" — format may have changed, check the Google AI Studio docs');
  }
} else {
  pass('GEMINI_API_KEY (not set — /profile/extract will return 502, all other endpoints work)');
}

// ---------------------------------------------------------------------------
// 8. GEMINI_MODEL
// ---------------------------------------------------------------------------
const geminiModel = process.env.GEMINI_MODEL ?? 'gemini-2.0-flash-lite';
pass(`GEMINI_MODEL=${geminiModel}`);

// ---------------------------------------------------------------------------
// 9. Live Supabase check (DATA_MODE=supabase only)
// ---------------------------------------------------------------------------
if (dataMode === 'supabase' && supabaseUrl && SUPABASE_URL_RE.test(supabaseUrl) && supabaseKey) {
  const { label: keyLabel, valid: keyValid } = classifySupabaseKey(supabaseKey);
  if (keyValid) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const client = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { count, error } = await client
        .from('jobs')
        .select('*', { count: 'exact', head: true })
        .eq('active', true);
      if (error) {
        fail('Supabase live check', error.message);
      } else if ((count ?? 0) >= 10) {
        pass(`Supabase live check: ${count} active jobs (>=10 required)`);
      } else {
        fail('Supabase live check', `only ${count} active job(s) — run seed.sql in the Supabase SQL editor`);
      }
    } catch (err) {
      fail('Supabase live check', err instanceof Error ? err.message : String(err));
    }
  }
}

// ---------------------------------------------------------------------------
// 10. Live Gemini check (key set only)
// ---------------------------------------------------------------------------
if (geminiKey) {
  try {
    const { extractField } = await import('../src/services/llm.js');
    const result = await extractField('en', 'yesno', 'yes', geminiKey, geminiModel, 8000);
    pass(`Gemini live check: value="${result.value}", confidence=${result.confidence}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Model name errors come through as specific messages
    if (msg.toLowerCase().includes('model') || msg.toLowerCase().includes('not found')) {
      fail('Gemini live check', `model "${geminiModel}" may be invalid — ${msg}`);
    } else {
      fail('Gemini live check', msg);
    }
  }
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log('');
if (exitCode === 0) {
  console.log('All checks passed.');
} else {
  console.error('One or more required checks failed. See FAIL lines above.');
}
process.exit(exitCode);
