import { Type, type Static } from '@sinclair/typebox';

export const IsolationLevelSchema = Type.Union([
  Type.Literal('READ UNCOMMITTED'),
  Type.Literal('READ COMMITTED'),
  Type.Literal('REPEATABLE READ'),
  Type.Literal('SERIALIZABLE'),
]);

export const TripSchema = Type.Object({
  trip_id: Type.Integer(),
  pickup_date: Type.String(),
  pickup_borough: Type.String(),
  payment_method: Type.String(),
  total_amount: Type.Number(),
  trip_distance: Type.Number(),
});

export type Trip = Static<typeof TripSchema>;

export const TripParamsSchema = Type.Object({
  tripId: Type.Integer({ minimum: 1 }),
});

export type TripParams = Static<typeof TripParamsSchema>;

export const ReadTripQuerySchema = Type.Object({
  sourceNode: Type.Optional(Type.Union([Type.Literal(1), Type.Literal(2), Type.Literal(3)])),
  isolationLevel: Type.Optional(IsolationLevelSchema),
});

export type ReadTripQuery = Static<typeof ReadTripQuerySchema>;

export const CreateTripBodySchema = Type.Object({
  trip_id: Type.Optional(Type.Integer({ minimum: 1 })),
  pickup_date: Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' }),
  pickup_borough: Type.String({ minLength: 1, maxLength: 50 }),
  payment_method: Type.String({ minLength: 1, maxLength: 30 }),
  total_amount: Type.Number({ exclusiveMinimum: 0, maximum: 999.99 }),
  trip_distance: Type.Number({ exclusiveMinimum: 0, maximum: 199.99 }),
  isolationLevel: Type.Optional(IsolationLevelSchema),
});

export type CreateTripBody = Static<typeof CreateTripBodySchema>;

export const UpdateTripBodySchema = Type.Object({
  pickup_borough: Type.Optional(Type.String({ minLength: 1, maxLength: 50 })),
  payment_method: Type.Optional(Type.String({ minLength: 1, maxLength: 30 })),
  total_amount: Type.Optional(Type.Number({ exclusiveMinimum: 0, maximum: 999.99 })),
  trip_distance: Type.Optional(Type.Number({ exclusiveMinimum: 0, maximum: 199.99 })),
  isolationLevel: Type.Optional(IsolationLevelSchema),
});

export type UpdateTripBody = Static<typeof UpdateTripBodySchema>;

export const TxMetadataSchema = Type.Object({
  txId: Type.String(),
  coordinatorNode: Type.Integer(),
  targetNodes: Type.Array(Type.Integer()),
  replicatedNodes: Type.Optional(Type.Array(Type.Integer())),
  pendingRecoveryNodes: Type.Optional(Type.Array(Type.Integer())),
  isolationLevel: IsolationLevelSchema,
  attempts: Type.Integer(),
  durationMs: Type.Number(),
});

export type TxMetadata = Static<typeof TxMetadataSchema>;

export const ReadTripResponseSchema = Type.Object({
  trip: TripSchema,
  meta: TxMetadataSchema,
});

export const WriteTripResponseSchema = Type.Object({
  trip: TripSchema,
  meta: TxMetadataSchema,
});

export const DeleteTripResponseSchema = Type.Object({
  deletedTripId: Type.Integer(),
  meta: TxMetadataSchema,
});

export const ErrorResponseSchema = Type.Object({
  error: Type.String(),
  message: Type.String(),
});
