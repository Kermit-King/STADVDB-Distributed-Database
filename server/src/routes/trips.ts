import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireTestLabAuthIfMarked } from '../config/testLabAuth.js';
import {
  CreateTripBodySchema,
  DeleteTripResponseSchema,
  ErrorResponseSchema,
  ReadTripQuerySchema,
  ReadTripResponseSchema,
  TripParamsSchema,
  UpdateTripBodySchema,
  WriteTripResponseSchema,
} from '../schemas/trips.js';
import {
  ConcurrencyConflictError,
  globalDelete,
  globalRead,
  globalUpdate,
  NotFoundError,
} from '../services/concurrency.js';
import {
  PendingRecoveryConflictError,
  replicateInsert,
  ReplicationUnavailableError,
} from '../services/replication.js';

import { recordTripEvents } from './telemetry.js';

export const tripsRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.addHook('onSend', recordTripEvents);
  app.post(
    '/',
    {
      preHandler: requireTestLabAuthIfMarked,
      schema: {
        body: CreateTripBodySchema,
        response: {
          201: WriteTripResponseSchema,
          400: ErrorResponseSchema,
          409: ErrorResponseSchema,
          503: ErrorResponseSchema,
          500: ErrorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const { isolationLevel, ...tripInput } = request.body;
      try {
        const result = await replicateInsert({
          trip: tripInput,
          logger: request.log,
          ...(isolationLevel !== undefined ? { isolationLevel } : {}),
        });
        return reply.code(201).send(result);
      } catch (err) {
        if (err instanceof ReplicationUnavailableError) {
          return reply.code(503).send({ error: 'SERVICE_UNAVAILABLE', message: err.message });
        }
        if (err instanceof PendingRecoveryConflictError) {
          return reply.code(409).send({ error: 'PENDING_RECOVERY_CONFLICT', message: err.message });
        }
        if (err instanceof ConcurrencyConflictError) {
          return reply.code(409).send({ error: 'CONCURRENCY_CONFLICT', message: err.message });
        }
        request.log.error(err, 'Failed to create trip');
        return reply.code(500).send({
          error: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    },
  );

  app.get(
    '/:tripId',
    {
      schema: {
        params: TripParamsSchema,
        querystring: ReadTripQuerySchema,
        response: {
          200: ReadTripResponseSchema,
          404: ErrorResponseSchema,
          500: ErrorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await globalRead({
          tripId: request.params.tripId,
          logger: request.log,
          ...(request.query.sourceNode !== undefined
            ? { sourceNode: request.query.sourceNode }
            : {}),
          ...(request.query.isolationLevel !== undefined
            ? { isolationLevel: request.query.isolationLevel }
            : {}),
        });
        return reply.code(200).send(result);
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: 'NOT_FOUND', message: err.message });
        }
        request.log.error(err, 'Failed to read trip');
        return reply.code(500).send({
          error: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    },
  );

  app.patch(
    '/:tripId',
    {
      preHandler: requireTestLabAuthIfMarked,
      schema: {
        params: TripParamsSchema,
        body: UpdateTripBodySchema,
        response: {
          200: WriteTripResponseSchema,
          400: ErrorResponseSchema,
          404: ErrorResponseSchema,
          409: ErrorResponseSchema,
          503: ErrorResponseSchema,
          500: ErrorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const { isolationLevel, ...patch } = request.body;
      if (Object.keys(patch).length === 0) {
        return reply.code(400).send({
          error: 'BAD_REQUEST',
          message: 'Provide at least one field to update.',
        });
      }

      try {
        const result = await globalUpdate({
          tripId: request.params.tripId,
          patch,
          logger: request.log,
          ...(isolationLevel !== undefined ? { isolationLevel } : {}),
        });
        return reply.code(200).send(result);
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: 'NOT_FOUND', message: err.message });
        }
        if (err instanceof PendingRecoveryConflictError) {
          return reply.code(409).send({ error: 'PENDING_RECOVERY_CONFLICT', message: err.message });
        }
        if (err instanceof ConcurrencyConflictError) {
          return reply.code(409).send({ error: 'CONCURRENCY_CONFLICT', message: err.message });
        }
        if (err instanceof ReplicationUnavailableError) {
          return reply.code(503).send({ error: 'SERVICE_UNAVAILABLE', message: err.message });
        }
        request.log.error(err, 'Failed to update trip');
        return reply.code(500).send({
          error: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    },
  );

  app.delete(
    '/:tripId',
    {
      preHandler: requireTestLabAuthIfMarked,
      schema: {
        params: TripParamsSchema,
        querystring: ReadTripQuerySchema,
        response: {
          200: DeleteTripResponseSchema,
          404: ErrorResponseSchema,
          409: ErrorResponseSchema,
          503: ErrorResponseSchema,
          500: ErrorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await globalDelete({
          tripId: request.params.tripId,
          logger: request.log,
          ...(request.query.isolationLevel !== undefined
            ? { isolationLevel: request.query.isolationLevel }
            : {}),
        });
        return reply.code(200).send(result);
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: 'NOT_FOUND', message: err.message });
        }
        if (err instanceof PendingRecoveryConflictError) {
          return reply.code(409).send({ error: 'PENDING_RECOVERY_CONFLICT', message: err.message });
        }
        if (err instanceof ConcurrencyConflictError) {
          return reply.code(409).send({ error: 'CONCURRENCY_CONFLICT', message: err.message });
        }
        if (err instanceof ReplicationUnavailableError) {
          return reply.code(503).send({ error: 'SERVICE_UNAVAILABLE', message: err.message });
        }
        request.log.error(err, 'Failed to delete trip');
        return reply.code(500).send({
          error: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    },
  );
};
