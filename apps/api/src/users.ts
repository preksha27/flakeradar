import type pg from 'pg';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export class EmailTakenError extends Error {}

/** The routes depend on this, not on Postgres, so tests can swap in a fake. */
export interface UserRepository {
  create(input: { email: string; passwordHash: string }): Promise<User>;
  findByEmail(email: string): Promise<User | undefined>;
}

const COLUMNS = `id, email, password_hash AS "passwordHash",
  created_at AS "createdAt", updated_at AS "updatedAt"`;

export function createPgUserRepository(pool: pg.Pool): UserRepository {
  return {
    async create({ email, passwordHash }) {
      try {
        // $1 and $2 are sent separately from the SQL, which prevents SQL injection.
        const { rows } = await pool.query<User>(
          `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING ${COLUMNS}`,
          [email, passwordHash],
        );
        return rows[0]!;
      } catch (err) {
        // 23505 is unique_violation. Relying on it avoids a check-then-insert race.
        const { code, constraint } = err as { code?: string; constraint?: string };
        if (code === '23505' && constraint === 'users_email_key') throw new EmailTakenError();
        throw err;
      }
    },

    async findByEmail(email) {
      const { rows } = await pool.query<User>(`SELECT ${COLUMNS} FROM users WHERE email = $1`, [
        email,
      ]);
      return rows[0];
    },
  };
}
