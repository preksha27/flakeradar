import type { PublicUser } from '@flakeradar/shared';
import * as argon2 from 'argon2';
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

function toPublicUser({ id, email, createdAt, updatedAt }: User): PublicUser {
  return { id, email, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

export function authRoutes(app: FastifyInstance, { users }: { users: UserRepository }) {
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
}
