import { describe, expect, it, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { requireRole } from '../src/middleware/auth';

function mockResponse() {
  const status = vi.fn();
  const json = vi.fn();
  const res = { status, json } as unknown as Response;
  status.mockReturnValue(res);
  return { res, status, json };
}

describe('admin authorization middleware', () => {
  it('blocks a normal user from admin-only routes', () => {
    const req = { currentUser: { role: 'user' } } as unknown as Request;
    const { res, status, json } = mockResponse();
    const next = vi.fn() as NextFunction;
    requireRole('admin')(req, res, next);
    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({ error: 'Insufficient permissions.' });
    expect(next).not.toHaveBeenCalled();
  });

  it('allows an administrator through admin-only middleware', () => {
    const req = { currentUser: { role: 'admin' } } as unknown as Request;
    const { res, status } = mockResponse();
    const next = vi.fn() as NextFunction;
    requireRole('admin')(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
  });

  it('blocks an administrator from user-only routes where required', () => {
    const req = { currentUser: { role: 'admin' } } as unknown as Request;
    const { res, status } = mockResponse();
    const next = vi.fn() as NextFunction;
    requireRole('user')(req, res, next);
    expect(status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
