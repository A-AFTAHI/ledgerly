import type { Request, Response, NextFunction } from 'express';

export class AppError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'error') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (m: string) => new AppError(400, m, 'bad_request');
export const unauthorized = (m = 'Unauthorized') => new AppError(401, m, 'unauthorized');
export const forbidden = (m = 'Forbidden') => new AppError(403, m, 'forbidden');
export const notFound = (m = 'Not found') => new AppError(404, m, 'not_found');
export const conflict = (m: string) => new AppError(409, m, 'conflict');
export const tooManyRequests = (m = 'Too many requests') => new AppError(429, m, 'too_many_requests');

type Handler = (req: Request, res: Response, next: NextFunction) => unknown | Promise<unknown>;

export function asyncHandler(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
