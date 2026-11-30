import cors from 'cors';

export function createCorsMiddleware(allowedOriginConfig: string): ReturnType<typeof cors> {
  const origins = allowedOriginConfig
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return cors({
    origin: (origin, callback) => {
      // Allow requests with no Origin header (curl, health checks)
      if (!origin) return callback(null, true);
      if (origins.includes(origin)) return callback(null, true);
      callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-device-id'],
    credentials: false,
  });
}
