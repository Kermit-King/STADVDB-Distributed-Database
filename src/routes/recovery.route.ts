import { FastifyInstance } from 'fastify';
import { syncMissedTransactions } from '../services/recovery.service';
import { NodeName } from '../config/dbConfig';

export async function recoveryRoutes(fastify: FastifyInstance) {
    fastify.post('/api/recovery/sync', async (request, reply) => {
        const { sourceNode, targetNode } = request.body as { sourceNode: NodeName, targetNode: NodeName };

        try {
            const result = await syncMissedTransactions(sourceNode, targetNode);
            return reply.status(200).send(result);
        } catch (error: any) {
            return reply.status(500).send({ error: "Sync failed", details: error.message });
        }
    });
}