import fastifyJwt from '@fastify/jwt';
import type { DependencyStatus, HealthResponse, LivenessResponse } from '@flakeradar/shared';
import Fastify, {
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';
import { authRoutes } from './auth.js';
import { registerErrorHandling } from './errors.js';
import type { UserRepository } from './users.js';

/** Each check resolves if the dependency is reachable and rejects if it is not. */
export interface HealthChecks {
  postgres: () => Promise<unknown>;
  redis: () => Promise<unknown>;
}

interface AppOptions {
  checks: HealthChecks;
  users: UserRepository;
  jwt: { secret: string; expiresIn: string };
  logger?: FastifyServerOptions['logger'];
}

export function buildApp({ checks, users, jwt, logger = false }: AppOptions) {
  const app = Fastify({ logger });
  registerErrorHandling(app);
  app.register(fastifyJwt, { secret: jwt.secret, sign: { expiresIn: jwt.expiresIn } });
  app.register(authRoutes, { users });

  async function run(name: keyof HealthChecks): Promise<DependencyStatus> {
    try {
      await checks[name]();
      return 'up';
    } catch (err) {
      // Log the reason, but don't expose connection details to the caller.
      app.log.error({ err, dependency: name }, 'health check failed');
      return 'down';
    }
  }

  async function readiness(_request: FastifyRequest, reply: FastifyReply) {
    const [postgres, redis] = await Promise.all([run('postgres'), run('redis')]);
    const healthy = postgres === 'up' && redis === 'up';
    const body: HealthResponse = {
      status: healthy ? 'ok' : 'degraded',
      checks: { postgres, redis },
    };
    return reply.code(healthy ? 200 : 503).send(body);
  }

  // Liveness: no dependency checks, because restarting the API cannot fix Postgres or Redis.
  app.get('/health/live', (): LivenessResponse => ({ status: 'ok' }));
  // Readiness: should this instance receive traffic?
  app.get('/health/ready', readiness);
  app.get('/health', readiness);

  return app;
}
