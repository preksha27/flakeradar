import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type HealthChecks } from '../src/app.js';

const up = () => Promise.resolve();
const down = () => Promise.reject(new Error('connection refused'));

describe('GET /health', () => {
  let app: ReturnType<typeof buildApp> | undefined;

  afterEach(async () => {
    await app?.close();
  });

  async function getHealth(checks: HealthChecks) {
    app = buildApp({ checks });
    return app.inject({ method: 'GET', url: '/health' });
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
});
