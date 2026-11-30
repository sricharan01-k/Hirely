import { Router } from 'express';
import { z } from 'zod';
import { extractField } from '../services/llm.js';
import { validationError } from '../middleware/errors.js';
import type { Repos } from '../repositories/types.js';
import config from '../config.js';

const bodySchema = z.object({
  language: z.enum(['te', 'hi', 'en']),
  step: z.enum(['work', 'years', 'area', 'yesno']),
  transcript: z
    .string()
    .transform((s) =>
      s
        .trim()
        // Strip control characters (except normal whitespace like space, tab, newline)
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ''),
    )
    .refine((s) => s.length >= 1 && s.length <= 300, {
      message: 'transcript must be 1–300 characters after cleaning',
    }),
});

export function createExtractRouter(_repos: Repos): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    const result = bodySchema.safeParse(req.body);
    if (!result.success) {
      return next(validationError(result.error.issues[0]?.message ?? 'Invalid input'));
    }

    const { language, step, transcript } = result.data;

    try {
      const extracted = await extractField(
        language,
        step,
        transcript,
        config.GEMINI_API_KEY,
        config.GEMINI_MODEL,
        config.LLM_TIMEOUT_MS,
      );

      const event = extracted.value === null ? 'extract_null' : 'extract_ok';
      console.log(JSON.stringify({ event, step, language }));

      res.status(200).json({ ok: true, data: extracted });
    } catch (err: unknown) {
      console.log(JSON.stringify({ event: 'extract_failed', step, language }));
      next(err);
    }
  });

  return router;
}
