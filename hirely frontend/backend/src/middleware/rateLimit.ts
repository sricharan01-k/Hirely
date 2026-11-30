import rateLimit from 'express-rate-limit';
import type { Request } from 'express';

export function createGeneralLimiter(perMin: number): ReturnType<typeof rateLimit> {
  return rateLimit({
    windowMs: 60 * 1000,
    max: perMin,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        ok: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });
}

export function createExtractLimiter(perMin: number): ReturnType<typeof rateLimit> {
  return rateLimit({
    windowMs: 60 * 1000,
    max: perMin,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req: Request) => {
      const ip = req.ip ?? 'unknown';
      const deviceId = (req.headers['x-device-id'] as string | undefined) ?? '';
      return `${ip}:${deviceId}`;
    },
    handler: (_req, res) => {
      res.status(429).json({
        ok: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });
}
