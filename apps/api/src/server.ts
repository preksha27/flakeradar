import { Redis } from 'ioredis';
import pg from 'pg';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createPgUserRepository } from './users.js';

// Give up after 2s so /health answers quickly instead of hanging.
const TIMEOUT_MS = 2000;

const config = loadConfig();

const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  connectionTimeoutMillis: TIMEOUT_MS,
  query_timeout: TIMEOUT_MS,
});
const redis = new Redis(config.REDIS_URL, {
  commandTimeout: TIMEOUT_MS,
  maxRetriesPerRequest: 1,
});

const app = buildApp({
  logger: true,
  users: createPgUserRepository(pool),
  jwt: { secret: config.JWT_SECRET, expiresIn: config.JWT_EXPIRES_IN },
  checks: {
    postgres: () => pool.query('SELECT 1'),
    redis: () => redis.ping(),
  },
});

// Without these listeners, a dropped connection would crash or spam the process.
pool.on('error', (err) => app.log.error({ err }, 'postgres connection error'));
redis.on('error', (err) => app.log.error({ err }, 'redis connection error'));

app.addHook('onClose', async () => {
  await pool.end();
  redis.disconnect();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close());
}

await app.listen({ host: config.HOST, port: config.PORT });
