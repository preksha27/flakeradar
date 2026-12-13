export type DependencyStatus = 'up' | 'down';

export interface HealthResponse {
  status: 'ok' | 'degraded';
  checks: {
    postgres: DependencyStatus;
    redis: DependencyStatus;
  };
}
