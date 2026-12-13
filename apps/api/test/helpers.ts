import { randomUUID } from 'node:crypto';
import { buildApp, type HealthChecks } from '../src/app.js';
import { EmailTakenError, type User, type UserRepository } from '../src/users.js';

/** An in-memory stand-in for the Postgres repository. */
export function createFakeUsers() {
  const rows = new Map<string, User>();
  const repository: UserRepository = {
    create({ email, passwordHash }) {
      if (rows.has(email)) return Promise.reject(new EmailTakenError());
      const now = new Date();
      const user = { id: randomUUID(), email, passwordHash, createdAt: now, updatedAt: now };
      rows.set(email, user);
      return Promise.resolve(user);
    },
    findByEmail: (email) => Promise.resolve(rows.get(email)),
  };
  return { rows, repository };
}

const up = () => Promise.resolve();

export function buildTestApp({
  checks = { postgres: up, redis: up },
  users = createFakeUsers().repository,
}: { checks?: HealthChecks; users?: UserRepository } = {}) {
  // A throwaway value that only signs tokens inside tests.
  const jwt = { secret: 'test-only-secret-that-is-32-chars-long', expiresIn: '15m' };
  return buildApp({ checks, users, jwt });
}
