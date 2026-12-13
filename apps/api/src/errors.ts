import type { ErrorDetail, ErrorResponse } from '@flakeradar/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

/** An expected failure that is safe to describe to the caller. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// Codes for errors Fastify raises itself, such as malformed JSON.
const CLIENT_ERROR_CODES: Record<number, string> = {
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
};

function body(code: string, message: string, details?: ErrorDetail[]): ErrorResponse {
  return { error: { code, message, ...(details && { details }) } };
}

export function registerErrorHandling(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof z.ZodError) {
      const details = error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return reply.code(400).send(body('VALIDATION_ERROR', 'Invalid request body', details));
    }

    if (error instanceof AppError) {
      return reply.code(error.statusCode).send(body(error.code, error.message));
    }

    const { statusCode, message } = error as { statusCode?: number; message: string };
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      const code = CLIENT_ERROR_CODES[statusCode] ?? 'BAD_REQUEST';
      return reply.code(statusCode).send(body(code, message));
    }

    // Anything else is a bug or an outage: log it, but tell the caller nothing about it.
    request.log.error({ err: error }, 'unhandled error');
    return reply.code(500).send(body('INTERNAL_ERROR', 'Something went wrong'));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(body('NOT_FOUND', 'Route not found')),
  );
}
