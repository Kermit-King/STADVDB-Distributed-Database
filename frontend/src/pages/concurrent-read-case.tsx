import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { demoMode, isolationLevels, taxiApi } from '@/data/taxi-api'

type Isolation = Parameters<typeof taxiApi.readTripForCase>[2]
type ReadResult = Awaited<ReturnType<typeof taxiApi.readTripForCase>>
type CaseInput = { tripId: number; partition: 2 | 3; isolation: Isolation }

async function runCase({ tripId, partition, isolation }: CaseInput) {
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
  return {
    tripId, reads, differences,
    verdict: !servedDirectly ? 'Inconclusive' : differences.length ? 'Fail' : 'Pass',
  }
}

export function ConcurrentReadCase() {
  const [trip, setTrip] = useState('')
  const [partition, setPartition] = useState<2 | 3>(2)
  const [isolation, setIsolation] = useState<Isolation>('REPEATABLE READ')
  const run = useMutation({ mutationFn: runCase })
  const tripId = Number(trip)
  const validTrip = /^[1-9]\d*$/.test(trip) && Number.isSafeInteger(tripId)
  const result = run.data

  if (demoMode) return <section className="panel activity-panel" aria-labelledby="concurrent-reads-title">
    <div className="section-heading"><h2 id="concurrent-reads-title">Case 1 · Concurrent reads</h2></div>
    <p className="empty-state">This case checks that Node 1 and the selected partition each return the same trip. Switch to live mode to run it against the database.</p>
  </section>

  return <section className="panel activity-panel" aria-labelledby="concurrent-reads-title">
    <div className="section-heading"><h2 id="concurrent-reads-title">Case 1 · Concurrent reads</h2></div>
    <p className="empty-state">Choose a test trip stored on Node 1 and its partition. Both reads should return the same values from their requested nodes.</p>
    <form className="table-toolbar" onSubmit={(event) => {
      event.preventDefault()
      if (validTrip && !run.isPending) run.mutate({ tripId, partition, isolation })
    }}>
      <label>Trip ID <input required inputMode="numeric" pattern="[1-9][0-9]*" value={trip} disabled={run.isPending} onChange={(event) => setTrip(event.target.value)} /></label>
      <label>Partition <select value={partition} disabled={run.isPending} onChange={(event) => setPartition(event.target.value === '3' ? 3 : 2)}>
        <option value="2">Node 2</option><option value="3">Node 3</option>
      </select></label>
      <label>Isolation level <select value={isolation} disabled={run.isPending} onChange={(event) => setIsolation(isolationLevels.find((level) => level === event.target.value) ?? isolation)}>
        {isolationLevels.map((level) => <option key={level}>{level}</option>)}
      </select></label>
      <Button type="submit" disabled={!validTrip || run.isPending}>{run.isPending ? 'Running…' : 'Run case'}</Button>
    </form>
    {run.isPending && <p className="empty-state" role="status">Reading from both nodes…</p>}
    {result && <>
      <p className="empty-state" role="status"><strong>{result.verdict} · Trip #{result.tripId}</strong>{' '}
        {result.verdict === 'Pass' ? 'Both requested nodes returned identical trip data.'
          : result.verdict === 'Inconclusive' ? 'A read failed, used fallback, or reported a different isolation level.'
            : `Differing fields: ${result.differences.join(', ')}.`}
      </p>
      <div className="table-scroll"><table className="data-table" aria-label="Concurrent read results">
        <thead><tr><th>Requested</th><th>Served by</th><th>Nodes tried</th><th>Isolation level</th><th>Duration</th><th>Transaction ID or error</th></tr></thead>
        <tbody>{result.reads.map(({ requested, response, error }) => {
          const meta = response?.meta
          const servedBy = meta?.targetNodes.at(-1)
          return <tr key={requested}>
            <td>Node {requested}</td>
            <td>{servedBy ? `Node ${servedBy}${servedBy !== requested ? ' (fallback)' : ''}` : '—'}</td>
            <td>{meta?.targetNodes.join(' → ') ?? '—'}</td>
            <td>{meta?.isolationLevel ?? '—'}</td>
            <td>{meta ? `${meta.durationMs} ms` : '—'}</td>
            <td>{meta?.txId ?? error}</td>
          </tr>
        })}</tbody>
      </table></div>
      {result.differences.length > 0 && <div className="table-scroll"><table className="data-table" aria-label="Differing trip values">
        <thead><tr><th>Field</th>{result.reads.map(({ requested }) => <th key={requested}>Requested Node {requested}</th>)}</tr></thead>
        <tbody>{result.differences.map((field) => <tr key={field}><th scope="row">{field}</th>
          {result.reads.map(({ requested, response }) => <td key={requested}>{response?.trip[field] ?? '—'}</td>)}
        </tr>)}</tbody>
      </table></div>}
    </>}
  </section>
}
