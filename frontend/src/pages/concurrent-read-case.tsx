import type { runConcurrentReadCase } from '@/data/concurrent-read'

export function ConcurrentReadResult({ result }: { result: Awaited<ReturnType<typeof runConcurrentReadCase>> }) {
  return <>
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
  </>
}
