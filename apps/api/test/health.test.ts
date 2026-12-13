import { afterEach, describe, expect, it, vi } from 'vitest';
import type { buildApp, HealthChecks } from '../src/app.js';
import { buildTestApp } from './helpers.js';

const up = () => Promise.resolve();
const down = () => Promise.reject(new Error('connection refused'));

describe('health endpoints', () => {
  let app: ReturnType<typeof buildApp> | undefined;

  afterEach(async () => {
    await app?.close();
  });

  async function getHealth(checks: HealthChecks, url = '/health') {
    app = buildTestApp({ checks });
    return app.inject({ method: 'GET', url });
  }

  it('returns 200 and ok when both dependencies are reachable', async () => {
    const response = await getHealth({ postgres: up, redis: up });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', checks: { postgres: 'up', redis: 'up' } });
  });

  it.each([
    { failing: 'postgres', checks: { postgres: down, redis: up } },
    { failing: 'redis', checks: { postgres: up, redis: down } },
  ])('returns 503 when $failing is unreachable', async ({ failing, checks }) => {
    const response = await getHealth(checks);

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ status: 'degraded', checks: { [failing]: 'down' } });
  });

  it('stays live without calling any dependency check', async () => {
    const check = vi.fn(down);

    const response = await getHealth({ postgres: check, redis: check }, '/health/live');

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
    expect(check).not.toHaveBeenCalled();
  });

  it('is not ready when a dependency is unreachable', async () => {
    const response = await getHealth({ postgres: up, redis: down }, '/health/ready');

    expect(response.statusCode).toBe(503);
  });
});
