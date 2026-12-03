import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { ApiError, demoMode, isolationLevels, taxiApi } from '@/data/taxi-api'
import type { IsolationLevel } from '@/data/taxi-api'
import { runConcurrentReadCase } from '@/data/concurrent-read'
import { ConcurrentReadResult } from './concurrent-read-case'
import type { NodeId } from '@/data/mock-service'

const sandbox = import.meta.env.VITE_TEST_LAB_SANDBOX === 'true' && !demoMode
const cases = [
  { id: 'read-read', label: 'Concurrency 1 · Concurrent reads' },
  { id: 'read-write', label: 'Concurrency 2 · Write and concurrent reads' },
  { id: 'write-write', label: 'Concurrency 3 · Concurrent writes' },
  { id: 'central-outage', label: 'Recovery 1 · Write while Node 1 is down' },
  { id: 'central-return', label: 'Recovery 2 · Replay after Node 1 returns' },
  { id: 'partition-outage', label: 'Recovery 3 · Write while the partition is down' },
  { id: 'partition-return', label: 'Recovery 4 · Replay after the partition returns' },
] as const

type CaseId = typeof cases[number]['id']
type Pending = { id: number; txId: string; source: NodeId; target: NodeId }
type Result = { verdict: 'Pass' | 'Fail'; evidence: string[] }

type SavedRun = {
  scenario: string
  isolation: IsolationLevel
  recordedAt: string
  verdict: Result['verdict'] | 'Inconclusive'
  evidence: string[]
}

function useSavedLabState<T>(name: string, initial: T) {
  const key = `nyc-taxi:test-lab:v1:${name}`
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = window.sessionStorage.getItem(key)
      return saved === null ? initial : JSON.parse(saved) as T
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      // The cases remain usable when browser storage is disabled.
    }
  }, [key, value])
  return [value, setValue] as const
}

function exportRuns(history: SavedRun[]) {
  const file = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = 'test-lab-results.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function requireCondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

async function readDirect(id: number, node: NodeId, isolation: IsolationLevel) {
  const response = await taxiApi.readTripForCase(id, node, isolation, AbortSignal.timeout(15_000))
  requireCondition(response.meta.targetNodes.at(-1) === node, `Read requested from Node ${node} used fallback.`)
  requireCondition(response.meta.isolationLevel === isolation, 'The requested isolation level was not applied.')
  return response.trip
}

async function createFixture(partition: 2 | 3, isolation: IsolationLevel, coordinator?: NodeId, testLabKey?: string) {
  return taxiApi.saveTrip({
    pickup_date: partition === 2 ? '2026-06-10' : '2026-06-20',
    pickup_borough: 'Queens', payment_method: 'Cash', total_amount: '10.00', trip_distance: '2.00',
  }, undefined, isolation, coordinator, testLabKey)
}

async function findLog(pending: Pending) {
  for (let offset = 0; offset <= 1_000_000; offset += 100) {
    const page = await taxiApi.getRecoveryLogs(pending.source, 100, offset)
    const entry = page.logs.find((row) => row.transactionId === pending.txId && row.targetNode === `node${pending.target}`)
    if (entry || !page.hasMore) return entry
  }
}

const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)

export function BackendCases() {
  const [selected, setSelected] = useState<CaseId>('read-read')
  const [trip, setTrip] = useState('')
  const [partition, setPartition] = useState<2 | 3>(2)
  const [isolation, setIsolation] = useState<IsolationLevel>('REPEATABLE READ')
  const [centralPending, setCentralPending] = useSavedLabState<Pending | null>('central-pending', null)
  const [partitionPending, setPartitionPending] = useSavedLabState<Pending | null>('partition-pending', null)
  const [testLabKey, setTestLabKey] = useSavedLabState<string>('passcode', '')
  const [history, setHistory] = useSavedLabState<SavedRun[]>('history', [])
  const centralCase = selected.startsWith('central-')
  const recoveryPending = centralCase ? centralPending : partitionPending
  const isRead = selected === 'read-read'
  const tripId = Number(trip)
  const validTrip = /^[1-9]\d*$/.test(trip) && Number.isSafeInteger(tripId)
  const isOutage = selected.endsWith('-outage')
  const isReplay = selected.endsWith('-return')
  const trimmedKey = testLabKey.trim()

  const canRun = isRead ? !demoMode && validTrip
    : sandbox && trimmedKey.length > 0 && !(isOutage && recoveryPending) && (!isReplay || Boolean(recoveryPending))
  const disabledReason = !canRun
    ? isRead
      ? (demoMode ? 'Switch off demo mode to run live concurrent reads.' : 'Enter a valid positive integer Trip ID to run this case.')
      : !sandbox
        ? 'Destructive Test Lab cases are disabled in this deployment (VITE_TEST_LAB_SANDBOX is not enabled).'
        : !trimmedKey
          ? 'Enter the demonstration passcode to unlock destructive Test Lab cases.'
          : isOutage && recoveryPending
            ? `Trip #${recoveryPending.id} is already queued for recovery. Run the matching replay case first.`
            : `Run Recovery ${centralCase ? 1 : 3} first to create a pending transaction for replay.`
    : null
  const run = useMutation({
    mutationFn: async () => {
      if (isRead) return { read: await runConcurrentReadCase({ tripId, partition, isolation }) }
      const evidence: string[] = []
      let cleanupId: number | undefined
      let verdict: Result['verdict'] = 'Pass'
      try {
        if (isReplay) {
          const pending = recoveryPending
          requireCondition(pending, 'Run the matching outage case first.')
          const health = await taxiApi.getHealth()
          requireCondition(health.nodes[pending.source].ok && health.nodes[pending.target].ok, 'Bring both test nodes online before replaying.')
          let log = await findLog(pending)
          requireCondition(log, 'The test transaction is missing from the recovery log.')
          if (log.status !== 'SYNCED') {
            const replay = await taxiApi.replayRecovery(pending.source, pending.target, trimmedKey)
            evidence.push(`Replay processed ${replay.syncedCount} entries.`)
            log = await findLog(pending)
          }
          requireCondition(log?.status === 'SYNCED', 'The test transaction is still pending. Run replay again.')
          const copies = await Promise.all([pending.source, pending.target].map((node) => readDirect(pending.id, node, isolation)))
          requireCondition(JSON.stringify(copies[0]) === JSON.stringify(copies[1]), 'The recovered trip differs from its source.')
          evidence.push(`Trip #${pending.id} matched on Nodes ${pending.source} and ${pending.target}. Transaction ${pending.txId} is replayed.`)
          cleanupId = pending.id
        } else if (isOutage) {
          const source = centralCase ? partition : 1
          const target = centralCase ? 1 : partition
          const health = await taxiApi.getHealth(undefined, source)
          requireCondition(health.nodeId === source, `Configure the sandbox API for Node ${source}.`)
          requireCondition(health.nodes[source].ok && !health.nodes[target].ok, `Keep Node ${source} online and take only the database on Node ${target} offline before running.`)
          const created = await createFixture(partition, isolation, source, trimmedKey)
          const pending: Pending = { id: created.trip.trip_id, txId: created.meta.txId, source, target }
          if (centralCase) setCentralPending(pending)
          else setPartitionPending(pending)
          evidence.push(`Trip #${pending.id} · transaction ${pending.txId}`)
          requireCondition(created.meta.coordinatorNode === source && created.meta.pendingRecoveryNodes?.includes(target), 'The write did not report the expected pending replica.')
          await readDirect(pending.id, source, isolation)
          const log = await findLog(pending)
          requireCondition(log?.status === 'COMMITTED_LOCAL_PENDING_RECOVERY', 'The source did not log the missed write.')
          evidence.push(`The write committed on Node ${source} and is pending on Node ${target}. Bring Node ${target} online and run the matching recovery case.`)
        } else {
          const health = await taxiApi.getHealth()
          requireCondition(health.nodeId === 1, 'Point the sandbox default API at Node 1.')
          requireCondition(health.nodes[1].ok && health.nodes[partition].ok, 'Bring Node 1 and the selected partition online.')
          if (selected === 'write-write') {
            const partitionApi = await taxiApi.getHealth(undefined, partition)
            requireCondition(partitionApi.nodeId === partition, `Configure the sandbox API for Node ${partition}.`)
          }
          const fixture = await createFixture(partition, isolation, undefined, trimmedKey)
          const id = fixture.trip.trip_id
          cleanupId = id
          evidence.push(`Disposable trip #${id}`)
          requireCondition(!fixture.meta.pendingRecoveryNodes?.length, 'Fixture creation reported a pending replica.')

          if (selected === 'read-write') {
            const write = taxiApi.updateTripForCase(id, { total_amount: 12 }, isolation, undefined, trimmedKey)
            const [written, first, second] = await Promise.allSettled([write, readDirect(id, 1, isolation), readDirect(id, partition, isolation)])
            requireCondition(written.status === 'fulfilled', written.status === 'rejected' ? errorText(written.reason) : 'Write failed.')
            evidence.push(`Write ${written.value.meta.txId} · ${written.value.meta.attempts} attempt(s) · ${written.value.meta.durationMs} ms`)
            for (const result of [first, second]) {
              requireCondition(result.status === 'fulfilled', result.status === 'rejected' ? errorText(result.reason) : 'Read failed.')
              requireCondition([10, 12].includes(result.value.total_amount), 'A concurrent read returned an unexpected value.')
            }
            evidence.push(`Concurrent read amounts: ${first.status === 'fulfilled' && first.value.total_amount} and ${second.status === 'fulfilled' && second.value.total_amount}.`)
          } else {
            const writes = await Promise.allSettled([
              taxiApi.updateTripForCase(id, { total_amount: 12 }, isolation, undefined, trimmedKey),
              taxiApi.updateTripForCase(id, { trip_distance: 3 }, isolation, partition, trimmedKey),
            ])
            for (const write of writes) {
              if (write.status === 'fulfilled') evidence.push(`Write ${write.value.meta.txId} · Node ${write.value.meta.coordinatorNode} · ${write.value.meta.attempts} attempt(s) · ${write.value.meta.durationMs} ms`)
              else if (write.reason instanceof ApiError && write.reason.status === 409) evidence.push('Write returned a concurrency conflict.')
              else evidence.push(errorText(write.reason))
            }
            requireCondition(writes[0]?.status !== 'fulfilled' || writes[0].value.meta.coordinatorNode === 1, 'The first write did not originate at Node 1.')
            requireCondition(writes[1]?.status !== 'fulfilled' || writes[1].value.meta.coordinatorNode === partition, 'The second write did not originate at the selected partition.')
            requireCondition(writes.every((write) => write.status === 'fulfilled'), 'Both changes must commit to demonstrate that neither update was lost.')
          }

          const [central, replica] = await Promise.all([readDirect(id, 1, isolation), readDirect(id, partition, isolation)])
          requireCondition(JSON.stringify(central) === JSON.stringify(replica), 'The final copies differ.')
          requireCondition(central.total_amount === 12 && central.trip_distance === (selected === 'write-write' ? 3 : 2), 'The final trip is missing an expected update.')
          evidence.push(`Both copies match. Amount ${central.total_amount}, distance ${central.trip_distance}.`)
        }
      } catch (error) {
        verdict = 'Fail'
        evidence.push(errorText(error))
      } finally {
        if (cleanupId !== undefined) {
          try {
            const deleted = await taxiApi.deleteTrip(cleanupId, trimmedKey)
            requireCondition(!deleted.meta.pendingRecoveryNodes?.length, 'Cleanup is pending on a replica.')
            evidence.push(`Removed disposable trip #${cleanupId}.`)
            if (isReplay && centralCase) setCentralPending(null)
            if (isReplay && !centralCase) setPartitionPending(null)
          } catch (error) {
            verdict = 'Fail'
            evidence.push(`Cleanup for trip #${cleanupId}: ${errorText(error)}`)
          }
        }
      }
      return { verdict, evidence } satisfies Result
    },
    onSuccess: (result) => {
      const scenario = cases.find(({ id }) => id === selected)?.label ?? selected
      const recordedAt = new Date().toISOString()
      const read = result.read
      if (read) {
        const evidence = [
          `Trip #${read.tripId}`,
          ...read.reads.map(({ requested, response, error }) => response
            ? `Node ${requested} requested, Node ${response.meta.targetNodes.at(-1)} served · ${response.meta.durationMs} ms · ${response.meta.txId}`
            : `Node ${requested}: ${error}`),
          ...(read.differences.length ? [`Differing fields: ${read.differences.join(', ')}`] : []),
        ]
        setHistory((runs) => [...runs, { scenario, isolation, recordedAt, verdict: read.verdict, evidence }])
      } else if (result.verdict && result.evidence) {
        const { verdict, evidence } = result
        setHistory((runs) => [...runs, { scenario, isolation, recordedAt, verdict, evidence }])
      }
    },
  })

  return <div className="panel activity-panel backend-case-panel">
    <div className="section-heading"><h2 id="backend-cases-heading">Backend cases</h2></div>
    {isRead && <p className="empty-state">{demoMode
      ? 'Switch to live mode to compare the trip on Node 1 and its partition.'
      : 'Choose a trip stored on Node 1 and the selected partition.'}</p>}
    {!isRead && !sandbox && <p className="empty-state">Run these cases from a local frontend connected to a dedicated test cluster. The cases create test trips and may replay queued writes.</p>}
    <form className="table-toolbar backend-case-form" onSubmit={(event) => { event.preventDefault(); if (canRun && !run.isPending) run.mutate() }}>
      <label>Case <select value={selected} disabled={run.isPending} onChange={(event) => {
        const next = cases.find(({ id }) => id === event.target.value)
        if (next) { setSelected(next.id); run.reset() }
      }}>{cases.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></label>
      {isRead && <label>Trip ID <input required inputMode="numeric" pattern="[1-9][0-9]*" value={trip} disabled={run.isPending} onChange={(event) => setTrip(event.target.value)} /></label>}
      {!isReplay && <label>Partition <select value={partition} disabled={run.isPending} onChange={(event) => setPartition(event.target.value === '3' ? 3 : 2)}>
        <option value="2">Node 2</option><option value="3">Node 3</option></select></label>}
      <label>Isolation <select value={isolation} disabled={run.isPending} onChange={(event) => {
        const value = isolationLevels.find((level) => level === event.target.value)
        if (value) setIsolation(value)
      }}>{isolationLevels.map((level) => <option key={level}>{level}</option>)}</select></label>
      {!isRead && sandbox && <label>Passcode <input type="password" placeholder="Demo passcode" value={testLabKey} disabled={run.isPending} onChange={(event) => setTestLabKey(event.target.value)} /></label>}
      <Button type="submit" disabled={!canRun || run.isPending}>{run.isPending ? 'Running…' : 'Run case'}</Button>
    </form>
    {disabledReason && <p className="empty-state">{disabledReason}</p>}
    {isOutage && <p className="empty-state">{recoveryPending ? `Trip #${recoveryPending.id} is waiting for its recovery case.` : `Take the test database on Node ${centralCase ? 1 : partition} offline before running.`}</p>}
    {isReplay && <p className="empty-state">{recoveryPending ? `Replay trip #${recoveryPending.id} from Node ${recoveryPending.source} to Node ${recoveryPending.target} after the target returns online.` : `Run Recovery ${centralCase ? 1 : 3} in this tab first to set the source and target for replay.`}</p>}
    {run.data?.read && <ConcurrentReadResult result={run.data.read} />}
    {run.isError && <p className="empty-state" role="alert">{errorText(run.error)}</p>}
    {history.length > 0 && <div className="section-heading">
      <h3>Run history</h3>
      <Button variant="outline" onClick={() => exportRuns(history)}>Export results</Button>
    </div>}
    {history.length > 0 && <ol className="event-list" aria-label="Case run history" aria-live="polite">
      {history.map((result, index) => <li key={index}><div>
        <strong>Run {index + 1} · {result.scenario} · {result.verdict}</strong>
        <small>{result.isolation} · <time dateTime={result.recordedAt}>{result.recordedAt}</time></small>
        {result.evidence.map((line, step) => <small key={step}>{line}</small>)}
      </div></li>)}
    </ol>}
  </div>
}
