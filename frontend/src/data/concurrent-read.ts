import { taxiApi } from './taxi-api'

type Isolation = Parameters<typeof taxiApi.readTripForCase>[2]
type ReadResult = Awaited<ReturnType<typeof taxiApi.readTripForCase>>
type CaseInput = { tripId: number; partition: 2 | 3; isolation: Isolation }

export async function runConcurrentReadCase({ tripId, partition, isolation }: CaseInput) {
  const requestedNodes = [1, partition] as const
  const reads = await Promise.all(requestedNodes.map(async (requested) => {
    try {
      const response = await taxiApi.readTripForCase(tripId, requested, isolation, AbortSignal.timeout(15_000))
      return { requested, response, error: null }
    } catch (error) {
      return { requested, response: null, error: error instanceof Error ? error.message : 'Read failed.' }
    }
  }))
  const [central, replica] = reads
  const servedDirectly = reads.every(({ requested, response }) =>
    response?.meta.targetNodes.at(-1) === requested && response.meta.isolationLevel === isolation)
  const left = central?.response?.trip
  const right = replica?.response?.trip
  const differences = left && right
    ? (Object.keys(left) as (keyof ReadResult['trip'])[]).filter((field) => left[field] !== right[field])
    : []
  const verdict: 'Inconclusive' | 'Fail' | 'Pass' = !servedDirectly ? 'Inconclusive' : differences.length ? 'Fail' : 'Pass'
  return { tripId, reads, differences, verdict }
}

