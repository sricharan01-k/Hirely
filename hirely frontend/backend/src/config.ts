import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(8787),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  ALLOWED_ORIGIN: z.string().default('http://localhost:5173'),
  RATE_LIMIT_PER_MIN: z.coerce.number().default(60),
  EXTRACT_RATE_LIMIT_PER_MIN: z.coerce.number().default(20),
  TRUST_PROXY: z.coerce.number().default(0),
  DATA_MODE: z.enum(['memory', 'supabase']).default('memory'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash-lite'),
  LLM_TIMEOUT_MS: z.coerce.number().default(4000),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const names = result.error.issues.map((i) => i.path.join('.')).join(', ');
  console.error(`Config validation failed. Invalid variables: ${names}`);
  process.exit(1);
}

const config = result.data;

if (config.DATA_MODE === 'memory' && config.NODE_ENV === 'production') {
  console.error('DATA_MODE=memory is not allowed in production');
  process.exit(1);
}

if (config.DATA_MODE === 'supabase') {
  const missing: string[] = [];
  if (!config.SUPABASE_URL) missing.push('SUPABASE_URL');
  if (!config.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (missing.length > 0) {
    console.error(`DATA_MODE=supabase requires: ${missing.join(', ')}`);
    process.exit(1);
  }
}

export default config;
