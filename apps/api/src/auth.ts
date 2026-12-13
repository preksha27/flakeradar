import type { PublicUser } from '@flakeradar/shared';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError } from './errors.js';
import { EmailTakenError, type User, type UserRepository } from './users.js';

// Trim and lowercase first, so "A@x.com " and "a@x.com" are the same account.
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

const registerSchema = z.object({
  email,
  // The maximum stops huge inputs from tying up the server while hashing.
  password: z.string().min(8).max(128),
});

// No password rules here: they apply when a password is set, not when it is checked.
const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

function toPublicUser({ id, email, createdAt, updatedAt }: User): PublicUser {
  return { id, email, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

export async function authRoutes(app: FastifyInstance, { users }: { users: UserRepository }) {
  // Verified against when the email is unknown, so both failures take similar time.
  const dummyHash = await argon2.hash(randomUUID());

  app.post('/auth/register', async (request, reply) => {
    const input = registerSchema.parse(request.body);
    // argon2id by default, with a random salt stored inside the returned string.
    const passwordHash = await argon2.hash(input.password);

    try {
      const user = await users.create({ email: input.email, passwordHash });
      return reply.code(201).send({ user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof EmailTakenError) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
      }
      throw err;
    }
  });

  app.post('/auth/login', async (request) => {
    const input = loginSchema.parse(request.body);
    const user = await users.findByEmail(input.email);
    const matches = await argon2.verify(user?.passwordHash ?? dummyHash, input.password);

    // One message for both cases, so callers cannot discover which emails exist.
    if (!user || !matches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // The payload is only signed, not encrypted: put nothing secret in it.
    return { token: app.jwt.sign({ sub: user.id }) };
  });
}
