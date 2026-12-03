import { nodes } from './mock-service'
import type { Activity, NodeId, NodeStatus, ReplicationLink, Trip, TripInput } from './mock-service'

export const isolationLevels = ['READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'] as const
export type IsolationLevel = typeof isolationLevels[number]
export const demoMode = import.meta.env.DEV && import.meta.env.VITE_DATA_MODE === 'demo'
const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${base}${path}`, options)
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    if (response.status === 500 && /^global(Read|Update|Delete) not implemented yet\b/.test(error?.message ?? '')) {
      throw new Error('This trip operation is still being implemented on the server.')
    }
    throw new ApiError(error?.message && (response.status < 500 || response.status === 503) ? error.message : `API request failed (${response.status}).`, response.status)
  }
  return response.json()
}

type ApiTrip = Omit<Trip, 'total_amount' | 'trip_distance'> & { total_amount: number; trip_distance: number }
type TripResult = { trip: ApiTrip; meta: { txId: string; coordinatorNode: NodeId; durationMs: number; attempts: number; pendingRecoveryNodes?: number[]; replicatedNodes?: number[] } }
type RecoveryLogApiRow = {
  logId: number
  transactionId: string
  targetNode: string
  operation: string
  status: string | null
  timestamp: string | null
  timestampEpoch?: string | number | null
}

type ClusterHealth = { nodeId: NodeId; isolationLevel: string; nodes: Record<NodeId, { ok: boolean }> }
type TripPage = { trips: Trip[]; hasMore: boolean }
type TripFilters = { tripId?: number; borough: string; paymentMethod: string; pickupDate: string; limit: number; offset: number }
type RecoveryLogPage = { sourceNode: NodeId; logs: RecoveryLogApiRow[]; hasMore: boolean }

function getHealth(signal?: AbortSignal, coordinator?: NodeId) {
  return request<ClusterHealth>(coordinator ? `/api/node${coordinator}/health` : '/health', { signal })
}

export function toDisplayTrip(trip: ApiTrip): Trip {
  return { ...trip, total_amount: String(trip.total_amount), trip_distance: String(trip.trip_distance) }
}

type TripEvent = {
  id: string
  kind: 'transaction' | 'replication'
  operation: string
  tripId: number | null
  coordinatorNode: NodeId
  nodeId: NodeId
  timestamp: string
  outcome: 'succeeded' | 'failed' | 'pending'
}
type DailyVolume = { day: string; transactions: number; failures: number; replications: number }

function displayEvent(event: TripEvent): Activity {
  const operation = { GET: 'Read', POST: 'Insert', PATCH: 'Update', DELETE: 'Delete' }[event.operation] ?? event.operation
  return {
    id: event.id,
    day: 0,
    time: '',
    timestamp: event.timestamp,
    kind: event.kind === 'transaction' ? 'Transaction' : 'Replication',
    title: `${operation}${event.tripId === null ? '' : ` trip #${event.tripId}`}`,
    source: event.coordinatorNode,
    destination: event.kind === 'replication' || event.nodeId !== event.coordinatorNode ? event.nodeId : undefined,
    outcome: event.outcome === 'failed' ? 'Failed' : event.outcome === 'pending' ? 'Queued for recovery' : 'Succeeded',
  }
}

async function telemetryFallbackNodes(error: unknown, signal?: AbortSignal, preferred?: NodeId) {
  // Older deployments return 500 when their telemetry database is unreachable.
  if (!(error instanceof ApiError) || ![500, 502, 503, 504].includes(error.status)) throw error
  const health = await getHealth(signal).catch(() => undefined)
  if (signal?.aborted) throw signal.reason
  if (health && health.nodes[health.nodeId].ok && error.status === 500) throw error
  const candidates = [...new Set<NodeId>([...(preferred ? [preferred] : []), 1, 2, 3])]
  return candidates.filter((node) => !health || (node !== health.nodeId && health.nodes[node].ok))
}

async function readTelemetry<T extends object>(path: string, signal?: AbortSignal, preferred?: NodeId) {
  try {
    return await request<T>(path, { signal })
  } catch (error) {
    for (const node of await telemetryFallbackNodes(error, signal, preferred)) {
      try {
        return await request<T>(`/api/node${node}${path}`, { signal })
      } catch {
        if (signal?.aborted) throw signal.reason
      }
    }
    throw error
  }
}

const eventPageSize = 25
type EventFeed = { servingNode: NodeId; events: TripEvent[]; nextCursor: string | null; before: string }
type EventCursor = { node: NodeId; before: string }
export type EventPage = { sources: NodeId[]; cursors: EventCursor[]; fallback: boolean }
type EventFilters = { kind: string; nodeId: string; from: string; to: string }

function fetchEventFeed(filters: EventFilters, signal?: AbortSignal, source?: NodeId, before = '') {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''))
  query.set('limit', String(eventPageSize))
  if (before) query.set('before', before)
  const prefix = source === undefined ? '' : `/api/node${source}`
  return request<Omit<EventFeed, 'before'>>(`${prefix}/api/events?${query}`, { signal }).then((feed) => ({ ...feed, before }))
}

function combineEventFeeds(feeds: EventFeed[], sources: NodeId[], fallback: boolean) {
  const rows = feeds.flatMap((feed) => feed.events.map((event) => ({ event, node: feed.servingNode })))
  rows.sort((left, right) => right.event.timestamp.localeCompare(left.event.timestamp) ||
    left.node - right.node || right.event.id.length - left.event.id.length || right.event.id.localeCompare(left.event.id))
  const visible = rows.slice(0, eventPageSize)
  const cursors = feeds.flatMap((feed) => {
    const emitted = visible.filter(({ node }) => node === feed.servingNode)
    if (!feed.nextCursor && emitted.length === feed.events.length) return []
    // Advance each node only past events that made it into the combined page.
    const before = emitted.at(-1)?.event.id ?? feed.before
    return [{ node: feed.servingNode, before }]
  })
  return {
    events: visible.map(({ event, node }) => displayEvent({ ...event, id: `${node}:${event.id}` })),
    sources,
    fallback,
    nextPage: cursors.length ? { sources, cursors, fallback } : null,
  }
}

function testLabHeaders(testLabKey?: string): Record<string, string> {
  if (!testLabKey) return {}
  return {
    'x-test-lab-request': 'true',
    'x-test-lab-key': testLabKey,
  }
}

export const taxiApi = {
  getHealth,
  readTripForCase(tripId: number, sourceNode: NodeId, isolationLevel: IsolationLevel, signal?: AbortSignal) {
    const query = new URLSearchParams({ sourceNode: String(sourceNode), isolationLevel })
    return request<{ trip: ApiTrip; meta: {
      txId: string
      coordinatorNode: NodeId
      targetNodes: NodeId[]
      isolationLevel: string
      durationMs: number
      attempts: number
    } }>(`/api/trips/${tripId}?${query}`, { signal })
  },
  async getEvents(filters: EventFilters, signal?: AbortSignal, source?: NodeId, page?: EventPage) {
    if (page) {
      const feeds = await Promise.all(page.cursors.map(({ node, before }) => fetchEventFeed(filters, signal, node, before)))
      return combineEventFeeds(feeds, page.sources, page.fallback)
    }
    try {
      const feed = await fetchEventFeed(filters, signal, source)
      return combineEventFeeds([feed], [feed.servingNode], false)
    } catch (error) {
      if (source !== undefined) throw error
      const nodes = await telemetryFallbackNodes(error, signal)
      const results = await Promise.allSettled(nodes.map((node) => fetchEventFeed(filters, signal, node)))
      const feeds = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : [])
      if (signal?.aborted) throw signal.reason
      if (!feeds.length) throw error
      return combineEventFeeds(feeds, feeds.map(({ servingNode }) => servingNode), true)
    }
  },
  async getMetrics(nodeId: NodeId, from: string, to: string, signal?: AbortSignal) {
    const query = new URLSearchParams({ nodeId: String(nodeId), from, to })
    const data = await readTelemetry<{ servingNode: NodeId; series: DailyVolume[]; activity: TripEvent[]; transactions: number; replications: number; failures: number }>(`/api/metrics?${query}`, signal, nodeId)
    return { ...data, activity: data.activity.map(displayEvent) }
  },
  async getNodeSummary(signal?: AbortSignal) {
    return request<{ nodes: { nodeId: NodeId; recordCount: number | null }[] }>('/api/nodes/summary', { signal })
  },
  async getCluster(signal?: AbortSignal) {
    const health = await getHealth(signal)
    return {
      nodes: nodes.map((node): typeof node & { status: NodeStatus } => ({ ...node, status: health.nodes[node.id].ok ? 'Online' : 'Offline' })),
      links: ([2, 3] as const).map((partition): ReplicationLink => ({
        partition,
        source: health.nodes[1].ok ? 1 : partition,
        destination: health.nodes[1].ok ? partition : 1,
        state: health.nodes[1].ok && health.nodes[partition].ok ? 'Idle' : 'Blocked',
      })),
      scenario: 'live',
      refreshedAt: new Date().toISOString(),
    }
  },
  async listTrips(filters: TripFilters, signal?: AbortSignal): Promise<TripPage> {
    if (filters.tripId !== undefined && !filters.borough && !filters.paymentMethod && !filters.pickupDate) {
      if (filters.offset > 0) return { trips: [], hasMore: false }
      try {
        const { trip } = await request<TripResult>(`/api/trips/${filters.tripId}`, { signal })
        return { trips: [toDisplayTrip(trip)], hasMore: false }
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return { trips: [], hasMore: false }
        throw error
      }
    }
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') query.set(key, String(value))
    }
    const page = await request<{ trips: ApiTrip[]; hasMore: boolean }>(`/api/trips?${query}`, { signal })
    return { trips: page.trips.map(toDisplayTrip), hasMore: page.hasMore }
  },
  saveTrip(input: TripInput, id?: number, isolationLevel?: IsolationLevel, coordinator?: NodeId, testLabKey?: string) {
    const { pickup_date, ...fields } = input
    const body = { ...fields, total_amount: Number(fields.total_amount), trip_distance: Number(fields.trip_distance), isolationLevel }
    const prefix = coordinator ? `/api/node${coordinator}` : ''
    return request<TripResult>(id === undefined ? `${prefix}/api/trips` : `${prefix}/api/trips/${id}`, {
      method: id === undefined ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json', ...testLabHeaders(testLabKey) },
      body: JSON.stringify(id === undefined ? { ...body, pickup_date } : body),
    })
  },
  updateTripForCase(id: number, patch: { total_amount?: number; trip_distance?: number }, isolationLevel: IsolationLevel, coordinator?: NodeId, testLabKey?: string) {
    const prefix = coordinator ? `/api/node${coordinator}` : ''
    return request<TripResult>(`${prefix}/api/trips/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...testLabHeaders(testLabKey) },
      body: JSON.stringify({ ...patch, isolationLevel }),
    })
  },
  deleteTrip(id: number, testLabKey?: string) {
    return request<{ meta: TripResult['meta']; trip?: never }>(`/api/trips/${id}`, {
      method: 'DELETE',
      headers: testLabHeaders(testLabKey),
    })
  },
  getRecoveryLogs(sourceNode: NodeId | undefined, limit: number, offset: number, signal?: AbortSignal) {
    const query = new URLSearchParams({ limit: String(limit), offset: String(offset) })
    if (sourceNode) query.set('sourceNode', String(sourceNode))
    return request<RecoveryLogPage>(`/api/recovery/logs?${query}`, { signal })
  },
  replayRecovery(sourceNode: NodeId, targetNode: NodeId, testLabKey?: string) {
    return request<{ syncedCount: number; hasMore: boolean }>('/api/recovery/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...testLabHeaders(testLabKey) },
      body: JSON.stringify({ sourceNode, targetNode }),
    })
  },
  verifyTestLabKey(testLabKey: string) {
    return request<{ enabled: boolean; authorized: boolean; nodeId: NodeId }>('/api/test-lab/verify', {
      method: 'POST',
      headers: { 'x-test-lab-key': testLabKey },
    })
  },
}
