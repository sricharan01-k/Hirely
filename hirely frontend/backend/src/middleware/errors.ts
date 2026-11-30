import type { Request, Response, NextFunction } from 'express';

export class AppError extends Error {
  constructor(
    public code: string,
    public override message: string,
    public status: number,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function notFound(): AppError {
  return new AppError('NOT_FOUND', 'Not found', 404);
}

export function validationError(msg: string): AppError {
  return new AppError('VALIDATION_ERROR', msg, 400);
}

export function alreadyApplied(): AppError {
  return new AppError('ALREADY_APPLIED', 'Already applied to this job', 409);
}

export function llmFailed(): AppError {
  return new AppError('LLM_FAILED', 'LLM call failed or key not configured', 502);
}

export function serverError(): AppError {
  return new AppError('SERVER_ERROR', 'Internal server error', 500);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.status).json({
      ok: false,
      error: { code: err.code, message: err.message },
    });
    return;
  }
  // Unknown error — do not leak details
  res.status(500).json({
    ok: false,
    error: { code: 'SERVER_ERROR', message: 'Internal server error' },
  });
}
