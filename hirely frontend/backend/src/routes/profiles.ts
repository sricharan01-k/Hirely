import { Router } from 'express';
import { z } from 'zod';
import type { Repos } from '../repositories/types.js';
import { notFound, validationError } from '../middleware/errors.js';

const CANONICAL_AREAS = [
  'Gachibowli',
  'Madhapur',
  'Kukatpally',
  'Ameerpet',
  'Secunderabad',
  'LB Nagar',
  'Uppal',
  'Hitech City',
] as const;

const areaMap = new Map(CANONICAL_AREAS.map((a) => [a.toLowerCase(), a]));

const createSchema = z.object({
  device_id: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  language: z.enum(['te', 'hi', 'en']),
  job_category: z.enum(['security', 'driver', 'cook', 'helper', 'delivery']),
  years: z.number().int().min(0).max(60),
  area: z.string().transform((s, ctx) => {
    const canonical = areaMap.get(s.toLowerCase());
    if (!canonical) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `area must be one of: ${CANONICAL_AREAS.join(', ')}` });
      return z.NEVER;
    }
    return canonical;
  }),
  expected_salary: z.number().int().min(1).max(1_000_000).optional(),
});

export function createProfilesRouter(repos: Repos): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    const result = createSchema.safeParse(req.body);
    if (!result.success) {
      return next(validationError(result.error.issues[0]?.message ?? 'Invalid input'));
    }

    try {
      const profile = await repos.profiles.create(result.data);
      console.log(JSON.stringify({ event: 'profile_created' }));
      res.status(201).json({
        ok: true,
        data: {
          id: profile.id,
          device_id: profile.device_id,
          job_category: profile.job_category,
          years: profile.years,
          area: profile.area,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    const deviceId = req.headers['x-device-id'] as string | undefined;
    if (!deviceId) {
      return next(validationError('x-device-id header is required'));
    }

    const idResult = z.string().uuid().safeParse(req.params['id']);
    if (!idResult.success) {
      return next(validationError('id must be a valid UUID'));
    }

    try {
      const profile = await repos.profiles.findById(idResult.data);
      if (!profile || profile.device_id !== deviceId) {
        return next(notFound());
      }

      await repos.profiles.delete(idResult.data);
      console.log(JSON.stringify({ event: 'profile_deleted' }));
      res.status(200).json({ ok: true, data: { deleted: true } });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
