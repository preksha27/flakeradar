import type { ErrorResponse, PublicUser } from '@flakeradar/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, createFakeUsers } from './helpers.js';

const credentials = { email: 'dev@example.com', password: 'correct-horse-battery' };

describe('auth', () => {
  let store: ReturnType<typeof createFakeUsers>;
  let app: ReturnType<typeof buildTestApp>;

  beforeEach(() => {
    store = createFakeUsers();
    app = buildTestApp({ users: store.repository });
  });

  afterEach(async () => {
    await app.close();
  });

  const register = (payload: object = credentials) =>
    app.inject({ method: 'POST', url: '/auth/register', payload });
  const login = (payload: object = credentials) =>
    app.inject({ method: 'POST', url: '/auth/login', payload });

  describe('POST /auth/register', () => {
    it('returns 201 with the user and stores only a hash', async () => {
      const response = await register();

      expect(response.statusCode).toBe(201);
      const { user } = response.json<{ user: PublicUser }>();
      expect(Object.keys(user).sort()).toEqual(['createdAt', 'email', 'id', 'updatedAt']);
      expect(user.email).toBe(credentials.email);
      expect(store.rows.get(credentials.email)?.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('returns 409 for an existing email, ignoring case and spaces', async () => {
      await register();

      const response = await register({ ...credentials, email: '  DEV@Example.com ' });

      expect(response.statusCode).toBe(409);
      expect(response.json<ErrorResponse>().error.code).toBe('EMAIL_TAKEN');
    });

    it('returns 400 with details for an invalid body', async () => {
      const response = await register({ email: 'not-an-email', password: 'short' });

      expect(response.statusCode).toBe(400);
      const { error } = response.json<ErrorResponse>();
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details?.map((detail) => detail.path)).toEqual(['email', 'password']);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await register();
    });

    it('returns a signed token that expires', async () => {
      const response = await login();

      expect(response.statusCode).toBe(200);
      const { token } = response.json<{ token: string }>();
      const payload = app.jwt.verify<{ sub: string; iat: number; exp: number }>(token);
      expect(payload.sub).toBe(store.rows.get(credentials.email)?.id);
      expect(payload.exp - payload.iat).toBe(15 * 60);
    });

    it.each([
      { name: 'a wrong password', body: { ...credentials, password: 'wrong-password' } },
      { name: 'an unknown email', body: { ...credentials, email: 'nobody@example.com' } },
    ])('returns the same 401 for $name', async ({ body }) => {
      const response = await login(body);

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      });
    });
  });

  describe('error shape', () => {
    it('covers malformed JSON', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/login',
        headers: { 'content-type': 'application/json' },
        payload: '{"email":',
      });

      expect(response.statusCode).toBe(400);
      expect(response.json<ErrorResponse>().error.code).toBe('BAD_REQUEST');
    });

    it('covers unknown routes', async () => {
      const response = await app.inject({ method: 'GET', url: '/nope' });

      expect(response.statusCode).toBe(404);
      expect(response.json<ErrorResponse>().error.code).toBe('NOT_FOUND');
    });

    it('hides the details of unexpected errors', async () => {
      store.repository.findByEmail = () =>
        Promise.reject(new Error('password authentication failed'));

      const response = await login();

      expect(response.statusCode).toBe(500);
      expect(response.json()).toEqual({
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
      });
    });
  });
});
