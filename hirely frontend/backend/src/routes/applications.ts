import { Router } from 'express';
import { z } from 'zod';
import type { Repos } from '../repositories/types.js';
import { notFound, validationError } from '../middleware/errors.js';

const createSchema = z.object({
  profile_id: z.string().uuid(),
  job_id: z.string().uuid(),
});

export function createApplicationsRouter(repos: Repos): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    const result = createSchema.safeParse(req.body);
    if (!result.success) {
      return next(validationError(result.error.issues[0]?.message ?? 'Invalid input'));
    }

    const { profile_id, job_id } = result.data;
    const headerDeviceId = req.headers['x-device-id'] as string | undefined;

    try {
      const profile = await repos.profiles.findById(profile_id);
      if (!profile) return next(notFound());

      const job = await repos.jobs.findById(job_id);
      if (!job || !job.active) return next(notFound());

      // If x-device-id header is present, it must match profile's device_id
      if (headerDeviceId !== undefined && headerDeviceId !== profile.device_id) {
        return next(notFound());
      }

      const application = await repos.applications.create({ profile_id, job_id });
      console.log(JSON.stringify({ event: 'application_sent' }));

      res.status(201).json({
        ok: true,
        data: { id: application.id, status: application.status },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (req, res, next) => {
    // device_id from header (priority) or query param
    const deviceId =
      (req.headers['x-device-id'] as string | undefined) ??
      (req.query['device_id'] as string | undefined);

    if (!deviceId) {
      return next(validationError('x-device-id header or device_id query parameter is required'));
    }

    try {
      const applications = await repos.applications.listByDeviceId(deviceId);
      res.status(200).json({ ok: true, data: applications });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
