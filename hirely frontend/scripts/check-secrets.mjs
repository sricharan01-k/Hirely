#!/usr/bin/env node
/**
 * Hirely secret scanner.
 * Scans frontend/src and frontend/dist (if present) for secret patterns.
 * Also reads backend/.env to extract actual key values and scans for those.
 *
 * Exits non-zero if any secrets are found.
 */

import { readFileSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import { readdirSync, statSync } from 'fs';

const ROOT = resolve(new URL('.', import.meta.url).pathname, '..');

// --- Patterns to detect ---
const STATIC_PATTERNS = [
  // Supabase new-style secret keys
  { name: 'Supabase secret key (sb_secret_)', re: /sb_secret_[A-Za-z0-9_-]+/ },
  // Google AI / Gemini API key (AIza + >=20 URL-safe chars)
  { name: 'Google/Gemini API key (AIza…)', re: /AIza[A-Za-z0-9_-]{20,}/ },
  // JWT with service_role in decoded payload
  { name: 'JWT with service_role payload', re: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/, check: isServiceRoleJwt },
];

function isServiceRoleJwt(match) {
  try {
    const parts = match.split('.');
    if (parts.length < 2) return false;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

// --- Read actual values from backend/.env to scan for them ---
function readEnvValues(envPath) {
  const values = [];
  if (!existsSync(envPath)) return values;
  const content = readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const eq = trimmed.indexOf('=');
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    // Only scan for values that look like secrets (non-empty, >8 chars)
    if (val && val.length > 8 && /[A-Za-z0-9_-]{8,}/.test(val)) {
      values.push({ key, val });
    }
  }
  return values;
}

// --- Collect files to scan ---
function collectFiles(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === 'node_modules' || entry === '.git') continue;
      collectFiles(full, files);
    } else if (stat.isFile()) {
      const ext = entry.split('.').pop().toLowerCase();
      if (['js', 'ts', 'jsx', 'tsx', 'mjs', 'cjs', 'json', 'html', 'css', 'env', 'env.local'].includes(ext)) {
        files.push(full);
      }
    }
  }
  return files;
}

// --- Scan ---
const scanDirs = [
  join(ROOT, 'frontend', 'src'),
  join(ROOT, 'frontend', 'dist'),
];

const envValues = readEnvValues(join(ROOT, 'backend', '.env'));

let totalFindings = 0;

for (const dir of scanDirs) {
  if (!existsSync(dir)) continue;
  const files = collectFiles(dir);

  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    const relPath = file.replace(ROOT, '').replace(/\\/g, '/');

    for (const pattern of STATIC_PATTERNS) {
      const matches = content.match(new RegExp(pattern.re, 'g')) ?? [];
      for (const match of matches) {
        if (pattern.check && !pattern.check(match)) continue;
        console.error(`FAIL  ${relPath}  —  ${pattern.name}`);
        totalFindings++;
      }
    }

    // Check for actual backend .env values
    for (const { key, val } of envValues) {
      if (content.includes(val)) {
        console.error(`FAIL  ${relPath}  —  actual value of ${key} found in frontend file`);
        totalFindings++;
      }
    }
  }
}

if (totalFindings === 0) {
  console.log('PASS  No secrets found in frontend source or build output.');
  process.exit(0);
} else {
  console.error(`\nFAIL  ${totalFindings} secret(s) found. Remove them before committing or deploying.`);
  process.exit(1);
}
