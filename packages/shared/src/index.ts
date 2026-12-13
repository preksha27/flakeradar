export type DependencyStatus = 'up' | 'down';

export interface HealthResponse {
  status: 'ok' | 'degraded';
  checks: {
    postgres: DependencyStatus;
    redis: DependencyStatus;
  };
}

export interface LivenessResponse {
  status: 'ok';
}

export interface ErrorDetail {
  path: string;
  message: string;
}

/** The shape of every error the API returns. */
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
}
