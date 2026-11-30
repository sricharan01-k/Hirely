import { Router } from 'express';
import { z } from 'zod';
import type { Repos } from '../repositories/types.js';
import { validationError } from '../middleware/errors.js';
import { sortJobsForArea } from '../repositories/memory.js';

const querySchema = z.object({
  category: z.string(),
  area: z.string().optional(),
  limit: z.coerce
    .number()
    .default(3)
    .refine((n) => n >= 1 && n <= 10, { message: 'limit must be between 1 and 10' }),
});

export function createJobsRouter(repos: Repos): Router {
  const router = Router();

  router.get('/match', async (req, res, next) => {
    const result = querySchema.safeParse(req.query);
    if (!result.success) {
      return next(validationError(result.error.issues[0]?.message ?? 'Invalid query'));
    }

    const { category, area, limit } = result.data;

    try {
      // Fetch up to 200 active jobs for the category, then re-sort with area
      const jobs = await repos.jobs.listByCategory(category, 200);
      const sorted = sortJobsForArea(jobs, area);
      const limited = sorted.slice(0, limit);

      res.status(200).json({
        ok: true,
        data: limited.map((j) => ({
          id: j.id,
          title: j.title,
          category: j.category,
          area: j.area,
          salary_monthly: j.salary_monthly,
          employer: j.employer,
          is_sample: j.is_sample,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
