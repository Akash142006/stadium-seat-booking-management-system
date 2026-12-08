import { NextFunction, Request, Response } from 'express';
import { verifyAuthToken } from '../utils/jwt';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import { query } from '../database/pool';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: 'customer' | 'admin';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

async function resolveUserFromHeader(authHeader?: string): Promise<AuthenticatedUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return null;
  }

  const payload = verifyAuthToken(token);
  const res = await query<{
    id: string;
    email: string;
    full_name: string;
    role: 'customer' | 'admin';
    is_active: boolean;
  }>('SELECT id, email, full_name, role, is_active FROM users WHERE id = $1', [
    payload.userId,
  ]);

  const user = res.rows[0];
  if (!user || !user.is_active) {
    throw new UnauthorizedError('User account is inactive or no longer exists');
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
  };
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveUserFromHeader(req.headers.authorization);
    if (!user) {
      throw new UnauthorizedError('Authorization bearer token is required');
    }
    req.user = user;
    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
    } else {
      next(new UnauthorizedError('Invalid or expired authentication token'));
    }
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveUserFromHeader(req.headers.authorization);
    if (user) {
      req.user = user;
    }
  } catch {
    // Public endpoint stays accessible even if client sends stale token
  }
  next();
}

export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new ForbiddenError('Administrator privileges required for this action'));
    return;
  }
  next();
}
