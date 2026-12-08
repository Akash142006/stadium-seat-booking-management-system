import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { query } from '../database/pool';
import { ConflictError, NotFoundError, UnauthorizedError } from '../utils/errors';
import { signAuthToken } from '../utils/jwt';

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: 'customer' | 'admin';
  phone: string | null;
  isActive: boolean;
  createdAt: string;
}

interface DbUserRow {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: 'customer' | 'admin';
  phone: string | null;
  is_active: boolean;
  created_at: Date;
}

function toPublicUser(row: DbUserRow): PublicUser {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    isActive: row.is_active,
    createdAt: row.created_at.toISOString(),
  };
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<{ user: PublicUser; token: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = await query<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(email) = $1',
    [normalizedEmail]
  );
  if (existing.rowCount && existing.rowCount > 0) {
    throw new ConflictError(
      'An account with this email address already exists',
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, env.bcryptRounds);

  const inserted = await query<DbUserRow>(
    `INSERT INTO users (full_name, email, password_hash, role, phone)
     VALUES ($1, $2, $3, 'customer', $4)
     RETURNING id, full_name, email, password_hash, role, phone, is_active, created_at`,
    [input.fullName.trim(), normalizedEmail, passwordHash, input.phone?.trim() || null]
  );

  const user = toPublicUser(inserted.rows[0]);
  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: PublicUser; token: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const res = await query<DbUserRow>(
    `SELECT id, full_name, email, password_hash, role, phone, is_active, created_at
     FROM users
     WHERE LOWER(email) = $1`,
    [normalizedEmail]
  );

  const row = res.rows[0];
  if (!row) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!row.is_active) {
    throw new UnauthorizedError(
      'This account has been deactivated. Contact an administrator.',
      'ACCOUNT_INACTIVE'
    );
  }

  const passwordMatch = await bcrypt.compare(input.password, row.password_hash);
  if (!passwordMatch) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const user = toPublicUser(row);
  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}

export async function getUserProfile(userId: string): Promise<PublicUser> {
  const res = await query<DbUserRow>(
    `SELECT id, full_name, email, password_hash, role, phone, is_active, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );
  if (!res.rows[0]) {
    throw new NotFoundError('User profile not found');
  }
  return toPublicUser(res.rows[0]);
}

export async function updateUserProfile(
  userId: string,
  input: { fullName?: string; phone?: string | null }
): Promise<PublicUser> {
  const res = await query<DbUserRow>(
    `UPDATE users
     SET
       full_name = COALESCE($2, full_name),
       phone = CASE WHEN $3::boolean THEN $4 ELSE phone END
     WHERE id = $1
     RETURNING id, full_name, email, password_hash, role, phone, is_active, created_at`,
    [
      userId,
      input.fullName?.trim() ?? null,
      input.phone !== undefined,
      input.phone ? input.phone.trim() : null,
    ]
  );
  if (!res.rows[0]) {
    throw new NotFoundError('User profile not found');
  }
  return toPublicUser(res.rows[0]);
}
