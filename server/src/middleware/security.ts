import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requestContext(req: Request, _res: Response, next: NextFunction) {
  req.requestId = randomUUID();
  next();
}

// SameSite cookies plus an exact Origin allow-list and a custom header mitigate CSRF.
// Production must be served over HTTPS from the configured frontend origin.
export function originAndCsrfGuard(req: Request, res: Response, next: NextFunction) {
  if (!MUTATING.has(req.method)) return next();
  const origin = req.get('origin');
  if (origin && origin !== env.frontendUrl) return res.status(403).json({ error: 'Untrusted request origin.' });
  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    return res.status(403).json({ error: 'Missing request validation header.' });
  }
  next();
}
