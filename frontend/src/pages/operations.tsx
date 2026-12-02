import { useState } from 'react'
import { NodeTopology } from '@/components/node-topology'
import { BackendCases } from './backend-cases'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ActivityList, NodeAvailability, PageHeading } from '@/components/dashboard-ui'
import { Button } from '@/components/ui/button'
import { clusterQueryKey, useCluster } from '@/data/cluster-query'
import { connectedNode, scenarios, taxiService } from '@/data/mock-service'
import type { Activity, NodeId } from '@/data/mock-service'
import { demoMode, taxiApi } from '@/data/taxi-api'

const activityQueryKey = ['activity-demo'] as const
const recoveryPageSize = 25
const nodeIds = [1, 2, 3] as const
const pendingStatus = 'COMMITTED_LOCAL_PENDING_RECOVERY'

function RecoveryLogs({ canReplay = false }: { canReplay?: boolean }) {
  const [source, setSource] = useState<NodeId>()
  const [page, setPage] = useState(0)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['recovery-logs', source, page],
    queryFn: ({ signal }) => taxiApi.getRecoveryLogs(source, recoveryPageSize, page * recoveryPageSize, signal),
    retry: false,
  })
  const replay = useMutation({
    mutationFn: ({ source, target }: { source: NodeId; target: NodeId }) => taxiApi.replayRecovery(source, target),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['recovery-logs'] }),
        client.invalidateQueries({ queryKey: ['node-summary'] }),
        client.invalidateQueries({ queryKey: ['trips'] }),
      ])
    },
  })
  const servingSource = query.data?.sourceNode
  return (
    <section className="panel" aria-label="Recovery logs">
      <div className="table-toolbar">
        <label>Source node{' '}
          <select value={source ?? ''} disabled={replay.isPending} onChange={(event) => {
            setSource(nodeIds.find((id) => String(id) === event.target.value))
            setPage(0)
            replay.reset()
          }}>
            <option value="">Application node{!source && servingSource ? ` (Node ${servingSource})` : ''}</option>
            {nodeIds.map((id) => <option key={id} value={id}>Node {id}</option>)}
          </select>
        </label>
      </div>
      {query.isPending && <p className="empty-state" role="status">Loading recovery logs…</p>}
      {query.isError && <p className="empty-state" role="alert">{query.error.message} Try selecting another source node. <button className="text-action" onClick={() => void query.refetch()}>Try again</button></p>}
      {replay.isError && <p className="empty-state" role="alert">{replay.error.message}</p>}
      {replay.isSuccess && <p className="empty-state" role="status">Replayed {replay.data.syncedCount} entries.{replay.data.hasMore && ' More entries are pending.'}</p>}
      {query.data && (query.data.logs.length === 0 ? <p className="empty-state">No recovery logs on this page.</p> : (
        <div className="table-scroll">
          <table className="data-table" aria-label="Recovery entries">
            <thead><tr><th>Recorded at</th><th>Transaction</th><th>Operation</th><th>Source</th><th>Target</th><th>Status</th>{canReplay && <th>Actions</th>}</tr></thead>
            <tbody>{query.data.logs.map((entry) => {
              const target = nodeIds.find((id) => entry.targetNode.toLowerCase() === `node${id}`)
              const pending = entry.status === pendingStatus
              return <tr key={entry.logId}>
                <td>{entry.timestamp?.replace('T', ' ') ?? '—'}</td>
                <td title={entry.transactionId}>{entry.transactionId.slice(0, 8)}</td>
                <td>{entry.operation}</td>
                <td>Node {query.data.sourceNode}</td>
                <td>{target ? `Node ${target}` : entry.targetNode}</td>
                <td>{pending ? 'Pending replay' : entry.status === 'SYNCED' ? 'Replayed' : entry.status ?? 'Unknown'}</td>
                {canReplay && <td>{pending && target && servingSource && target !== servingSource &&
                  <Button variant="outline" size="sm" disabled={replay.isPending} onClick={() => replay.mutate({ source: servingSource, target })}>Replay to Node {target}</Button>}</td>}
              </tr>
            })}</tbody>
          </table>
        </div>
      ))}
      {(query.isSuccess || page > 0) && <div className="pagination">
        <span>Page {page + 1}</span>
        <div>
          <Button variant="outline" disabled={page === 0 || replay.isPending} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button variant="outline" disabled={!query.data?.hasMore || replay.isPending || page >= 40_000} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </div>}
    </section>
  )
}

export function ActivityPage({ kind }: { kind?: Activity['kind'] }) {
  if (demoMode) return <DemoActivityPage kind={kind} />
  const title = kind === 'Transaction' ? 'Transactions' : kind === 'Replication' ? 'Replication' : 'Activity Logs'
  return <div className="inner-page">
    <PageHeading title={title} />
    {kind === 'Transaction' || kind === 'Replication' ? <TripEventFeed key={kind} kind={kind} /> : <LiveActivityLogs />}
  </div>
}

function LiveActivityLogs() {
  const [params, setParams] = useSearchParams()
  const recovery = params.get('feed') === 'recovery'
  return <>
    <div className="panel table-toolbar standalone-toolbar">
      <select aria-label="Activity feed" value={recovery ? 'recovery' : 'trips'} onChange={(event) => setParams({ feed: event.target.value })}>
        <option value="trips">Trip and replication events</option>
        <option value="recovery">Recovery entries</option>
      </select>
    </div>
    {recovery ? <RecoveryLogs /> : <TripEventFeed />}
  </>
}

function TripEventFeed({ kind }: { kind?: 'Transaction' | 'Replication' }) {
  const [nodeId, setNode] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [source, setSource] = useState<NodeId>()
  const [pages, setPages] = useState<{ before: string; source: NodeId }[]>([])
  const page = pages.at(-1)
  const servingSource = page?.source ?? source
  const invalid = Boolean(from && to && from > to)
  const filters = { kind: kind?.toLowerCase() ?? '', nodeId, from, to, before: page?.before ?? '' }
  const query = useQuery({
    queryKey: ['trip-events', filters, servingSource],
    queryFn: ({ signal }) => taxiApi.getEvents(filters, signal, servingSource),
    enabled: !invalid,
    refetchInterval: pages.length === 0 ? 10_000 : false,
    retry: false,
  })

  return <>
    <div className="panel table-toolbar standalone-toolbar">
      <label>Event source <select value={source ?? ''} onChange={(event) => {
        setSource(nodeIds.find((id) => String(id) === event.target.value))
        setPages([])
      }}>
        <option value="">Automatic</option>
        {nodeIds.map((id) => <option key={id} value={id}>Node {id}</option>)}
      </select></label>
      <select aria-label="Filter by event node" value={nodeId} onChange={(event) => { setNode(event.target.value); setPages([]) }}>
        <option value="">All event nodes</option>
        {nodeIds.map((id) => <option key={id} value={id}>Node {id}</option>)}
      </select>
      <label>From <input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPages([]) }} /></label>
      <label>To <input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPages([]) }} /></label>
      {query.data && <span>{query.data.fallback && 'Default feed unavailable · '}Recorded by Node {query.data.servingNode} · UTC</span>}
    </div>
    {invalid && <p className="panel empty-state" role="alert">The start date must precede the end date.</p>}
    {!invalid && query.isPending && <p className="panel empty-state" role="status">Loading events…</p>}
    {query.isError && <p className="panel empty-state" role="alert">{servingSource ? `Events from Node ${servingSource} are unavailable. Choose another event source or retry.` : 'No event feed could be loaded. Choose a node or retry.'} <button className="text-action" onClick={() => void query.refetch()}>Try again</button></p>}
    {query.data && <ActivityList events={query.data.events} />}
    {(query.data || pages.length > 0) && <div className="pagination">
      <span>Page {pages.length + 1}</span>
      <div>
        <Button variant="outline" disabled={pages.length === 0} onClick={() => setPages(pages.slice(0, -1))}>Previous</Button>
        <Button variant="outline" disabled={!query.data?.nextCursor} onClick={() => {
          const data = query.data
          if (data?.nextCursor) setPages([...pages, { before: data.nextCursor, source: data.servingNode }])
        }}>Next</Button>
      </div>
    </div>}
  </>
}

function DemoActivityPage({ kind }: { kind?: Activity['kind'] }) {
  const [params, setParams] = useSearchParams()
  const query = useQuery({ queryKey: activityQueryKey, queryFn: () => taxiService.getActivity() })
  const term = params.get('q') ?? ''
  const node = params.get('node') ?? ''
  const title = kind === 'Transaction' ? 'Transactions' : kind === 'Replication' ? 'Replication' : 'Activity Logs'
  const description = kind === 'Transaction' ? 'Inspect reads, writes, and their outcomes.' : kind === 'Replication' ? 'Inspect transfers between the central node and its partitions.' : 'Browse events across the distributed database.'
  const search = term.trim().toLowerCase()
  const visible = (query.data ?? []).filter((event) => (!kind || event.kind === kind) &&
    (!node || String(event.source) === node || String(event.destination) === node) &&
    `${event.id} ${event.title} ${event.outcome}`.toLowerCase().includes(search))

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'q' })
  }

  return (
    <div className="inner-page">
      <PageHeading title={title} description={description} showDemoLabel={demoMode} />
      <div className="panel table-toolbar standalone-toolbar">
        <input type="search" aria-label="Search events" placeholder="Search events…" value={term} onChange={(event) => setFilter('q', event.target.value)} />
        <select aria-label="Filter events by node" value={node} onChange={(event) => setFilter('node', event.target.value)}>
          <option value="">All nodes</option><option value="1">Node 1</option><option value="2">Node 2</option><option value="3">Node 3</option>
        </select>
      </div>
      {query.isPending && <p className="panel empty-state" role="status">Loading events…</p>}
      {query.isError && <p className="panel empty-state" role="alert">Unable to load events. <button className="text-action" onClick={() => void query.refetch()}>Try again</button></p>}
      {query.isSuccess && <ActivityList events={visible} />}
    </div>
  )
}

export function RecoveryPage() {
  const cluster = useCluster(15_000, true)
  const activity = useQuery({ queryKey: activityQueryKey, queryFn: () => taxiService.getActivity(), enabled: demoMode })
  return (
    <div className="inner-page">
      <PageHeading title="Recovery" description="Check node availability and recovery events." showDemoLabel={demoMode}>
        <Button asChild variant="outline"><Link to="/test-lab">Open Test Lab</Link></Button>
      </PageHeading>
      <section className="panel activity-panel" aria-labelledby="availability-title">
        <div className="section-heading"><h2 id="availability-title">Node availability</h2></div>
        {cluster.isPending && <p className="empty-state" role="status">Loading nodes…</p>}
        {cluster.isError && <p className="empty-state" role="alert">Unable to load node availability.</p>}
        {cluster.data && <ul className="event-list">
          {cluster.data.nodes.map((node) => <li key={node.id}><strong>Node {node.id} · {node.role}</strong><NodeAvailability status={node.status} /></li>)}
        </ul>}
      </section>
      {demoMode && activity.isPending && <p className="panel empty-state" role="status">Loading recovery events…</p>}
      {demoMode && activity.isError && <p className="panel empty-state" role="alert">Unable to load recovery events.</p>}
      {!demoMode && <RecoveryLogs canReplay />}
      {demoMode && activity.data && <ActivityList events={activity.data.filter((event) => event.kind === 'Recovery')} />}
    </div>
  )
}

export function TestLabPage() {
  const cluster = useCluster(false)
  const [previewNode, setPreviewNode] = useState<NodeId>(1)
  const client = useQueryClient()
  const [feedback, setFeedback] = useState('')
  const mutation = useMutation({
    mutationFn: taxiService.setScenario,
    onSuccess: async (_result, id) => {
      await client.invalidateQueries({ queryKey: clusterQueryKey })
      setFeedback(`Preview applied: ${scenarios.find((scenario) => scenario.id === id)?.label}.`)
    },
  })

  return (
    <div className="inner-page">
      <PageHeading title="Test Lab" description="Run database test cases and preview node availability." showDemoLabel={demoMode} />
      <section className="test-lab-group" aria-labelledby="backend-cases-heading">
        <h2 id="backend-cases-heading">Backend cases</h2>
        <BackendCases />
      </section>
      <section className="test-lab-group" aria-labelledby="visual-tests-heading">
        <h2 id="visual-tests-heading">Visual tests</h2>
        <section className="panel activity-panel" aria-labelledby="scenario-title">
          <div className="section-heading"><h2 id="scenario-title">Availability previews</h2></div>
          {cluster.isPending && <p className="empty-state" role="status">Loading current preview…</p>}
          {cluster.isError && <p className="empty-state" role="alert">Unable to load the current preview.</p>}
          {cluster.data && <div className="availability-preview">
            <NodeTopology
              nodes={cluster.data.nodes.map((node) => ({ ...node, recordCount: node.status === 'Offline' ? null : node.recordCount }))}
              links={cluster.data.links}
              selected={previewNode}
              onSelect={setPreviewNode}
              animate={false}
            />
          </div>}
          <ul className="event-list">
            {scenarios.map((scenario) => <li key={scenario.id}>
              <div><strong>{scenario.label}</strong><small>{scenario.description}</small></div>
              <Button variant="outline" disabled={cluster.data?.scenario === scenario.id || mutation.isPending} onClick={() => { setFeedback(''); mutation.mutate(scenario.id) }}>
                {cluster.data?.scenario === scenario.id ? 'Active preview' : 'Apply preview'}
              </Button>
            </li>)}
          </ul>
        </section>
        {mutation.isError && <p role="alert" className="form-error">{mutation.error.message}</p>}
        <div role="status" className={feedback ? 'save-feedback' : 'sr-only'}>{feedback}</div>
        {demoMode && <Link className="inline-link" to="/">View Overview</Link>}
      </section>
    </div>
  )
}

export function SettingsPage() {
  const health = useQuery({
    queryKey: ['server-health'],
    queryFn: ({ signal }) => taxiApi.getHealth(signal),
    enabled: !demoMode,
    refetchInterval: 15_000,
  })
  return (
    <div className="inner-page">
      <PageHeading title="Settings" showDemoLabel={demoMode} />
      <section className="panel activity-panel" aria-labelledby="connection-title">
        <div className="section-heading"><h2 id="connection-title">Connection</h2></div>
        <dl className="event-list settings-list">
          <div><dt>Application instance</dt><dd>{demoMode ? `Node ${connectedNode} · Central` : health.data ? `Node ${health.data.nodeId}` : '—'}</dd></div>
          <div><dt>Data source</dt><dd>{demoMode ? 'Local demo fixtures' : 'Fastify API'}</dd></div>
          {!demoMode && health.data && <div><dt>Serving node database</dt><dd>
            <NodeAvailability status={health.data.nodes[health.data.nodeId].ok ? 'Online' : 'Offline'} />
          </dd></div>}
          {!demoMode && <div><dt>Default isolation level</dt><dd>{health.data?.isolationLevel ?? '—'}</dd></div>}
        </dl>
        {!demoMode && health.isPending && <p className="empty-state" role="status">Loading connection details…</p>}
        {!demoMode && health.isError && <p className="empty-state" role="alert">{health.error.message} <button className="text-action" onClick={() => void health.refetch()}>Try again</button></p>}
      </section>
    </div>
  )
}
