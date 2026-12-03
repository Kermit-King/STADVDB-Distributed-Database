import { timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from './env.js';

function keysMatch(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Server-side authorization guard for destructive Test Lab operations.
 * Rejects with 403 unless TEST_LAB_ENABLED=true, TEST_LAB_KEY is configured,
 * and the request provides a matching `x-test-lab-key` header.
 */
export async function requireTestLabAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (!env.testLabEnabled || !env.testLabKey) {
    return reply.code(403).send({
      error: 'TEST_LAB_DISABLED',
      message: 'Protected Test Lab operations are disabled on this server.',
    });
  }

  const rawHeader = request.headers['x-test-lab-key'];
  const provided = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (!provided || !keysMatch(env.testLabKey, provided.trim())) {
    return reply.code(403).send({
      error: 'TEST_LAB_UNAUTHORIZED',
      message: 'Valid Test Lab authorization passcode is required.',
    });
  }
}

export async function requireTestLabAuthIfMarked(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const marker = request.headers['x-test-lab-request'];
  if (marker === 'true') {
    return requireTestLabAuth(request, reply);
  }
}
