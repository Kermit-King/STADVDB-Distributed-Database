import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ActivityList, NodeAvailability, PageHeading } from '@/components/dashboard-ui'
import { Button } from '@/components/ui/button'
import { clusterQueryKey, useCluster } from '@/data/cluster-query'
import { connectedNode, scenarios, taxiService } from '@/data/mock-service'
import type { Activity } from '@/data/mock-service'
import { demoMode, taxiApi } from '@/data/taxi-api'

const activityQueryKey = [demoMode ? 'activity-demo' : 'activity-live'] as const

function fetchActivity(signal?: AbortSignal) {
  return demoMode ? taxiService.getActivity() : taxiApi.getRecoveryLogs(undefined, signal)
}

export function ActivityPage({ kind }: { kind?: Activity['kind'] }) {
  const [params, setParams] = useSearchParams()
  const query = useQuery({ queryKey: activityQueryKey, queryFn: ({ signal }) => fetchActivity(signal) })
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
  const activity = useQuery({ queryKey: activityQueryKey, queryFn: ({ signal }) => fetchActivity(signal) })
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
      {activity.isPending && <p className="panel empty-state" role="status">Loading recovery events…</p>}
      {activity.isError && <p className="panel empty-state" role="alert">Unable to load recovery events.</p>}
      {activity.data && <ActivityList events={activity.data.filter((event) => event.kind === 'Recovery')} />}
    </div>
  )
}

export function TestLabPage() {
  const cluster = useCluster()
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
      <PageHeading title="Test Lab" description="Preview how the dashboard displays changes in node availability." />
      <section className="panel activity-panel" aria-labelledby="scenario-title">
        <div className="section-heading"><h2 id="scenario-title">Availability previews</h2></div>
        {cluster.isPending && <p className="empty-state" role="status">Loading current preview…</p>}
        {cluster.isError && <p className="empty-state" role="alert">Unable to load the current preview.</p>}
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
      <Link className="inline-link" to="/">View Overview</Link>
    </div>
  )
}

export function SettingsPage() {
  return (
    <div className="inner-page">
      <PageHeading title="Settings" />
      <section className="panel activity-panel" aria-labelledby="connection-title">
        <div className="section-heading"><h2 id="connection-title">Connection</h2></div>
        <dl className="event-list settings-list">
          <div><dt>Application instance</dt><dd>Node {connectedNode} · Central</dd></div>
          <div><dt>Data source</dt><dd>Local demo fixtures</dd></div>
        </dl>
      </section>
    </div>
  )
}
