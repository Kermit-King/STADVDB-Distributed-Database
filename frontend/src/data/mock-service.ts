import seedTrips from './seed-trips.json'

export type NodeId = 1 | 2 | 3
export type NodeStatus = 'Online' | 'Offline' | 'Recovering'
export type ReplicationLink = {
  partition: 2 | 3
  source: NodeId
  destination: NodeId
  state: 'Idle' | 'Replicating' | 'Blocked' | 'Catching up'
  eventId?: string
}
export type Trip = {
  trip_id: number
  pickup_date: string
  pickup_borough: string
  payment_method: string
  total_amount: string
  trip_distance: string
}
export type TripInput = Omit<Trip, 'trip_id'>

export const connectedNode: NodeId = 1

export const nodes = [
  { id: 1, role: 'Central', recordCount: 24000, coverage: 'June 1–30, 2026' },
  { id: 2, role: 'Partition A', recordCount: 12000, coverage: 'June 1–15, 2026' },
  { id: 3, role: 'Partition B', recordCount: 12000, coverage: 'June 16–30, 2026' },
] as const

export const periods = [
  { id: 'june', label: 'June 1–30, 2026', start: 1, end: 30 },
  { id: 'first-half', label: 'June 1–15, 2026', start: 1, end: 15 },
  { id: 'second-half', label: 'June 16–30, 2026', start: 16, end: 30 },
] as const

export const scenarios = [
  { id: 'healthy', label: 'All nodes online', description: 'Central and both partitions are available.', status: {} },
  { id: 'partition-offline', label: 'Partition A offline', description: 'Node 2 is unreachable. The other nodes stay online.', status: { 2: 'Offline' } },
  { id: 'central-offline', label: 'Central offline', description: 'Node 1 is unreachable. Both partitions remain online.', status: { 1: 'Offline' } },
  { id: 'partition-b-offline', label: 'Partition B offline', description: 'Only Node 3 is unreachable.', status: { 3: 'Offline' } },
  { id: 'central-a-offline', label: 'Only Partition B online', description: 'Nodes 1 and 2 are unreachable.', status: { 1: 'Offline', 2: 'Offline' } },
  { id: 'central-b-offline', label: 'Only Partition A online', description: 'Nodes 1 and 3 are unreachable.', status: { 1: 'Offline', 3: 'Offline' } },
  { id: 'partitions-offline', label: 'Only Central online', description: 'Nodes 2 and 3 are unreachable.', status: { 2: 'Offline', 3: 'Offline' } },
  { id: 'all-offline', label: 'All nodes offline', description: 'None of the databases can be reached.', status: { 1: 'Offline', 2: 'Offline', 3: 'Offline' } },
  { id: 'partition-recovering', label: 'Partition A recovering', description: 'Node 2 is online again and marked as recovering.', status: { 2: 'Recovering' } },
] satisfies { id: string; label: string; description: string; status: Partial<Record<NodeId, NodeStatus>> }[]

export type Activity = {
  id: string
  day: number
  time: string
  timestamp?: string
  title: string
  kind: 'Transaction' | 'Replication' | 'Recovery'
  source: NodeId
  destination?: NodeId
  outcome: 'Committed' | 'Succeeded' | 'Restored' | 'Rolled back' | 'Failed' | 'Queued for recovery'
}

const activity: Activity[] = [
  { id: 'EVT-1086', day: 30, time: '16:42', title: 'Trip 15,831 updated', kind: 'Transaction', source: 1, outcome: 'Committed' },
  { id: 'EVT-1085', day: 30, time: '16:41', title: 'Trip update replicated', kind: 'Replication', source: 1, destination: 3, outcome: 'Succeeded' },
  { id: 'EVT-1084', day: 30, time: '16:29', title: 'Trip records queried', kind: 'Transaction', source: 3, outcome: 'Committed' },
  { id: 'EVT-1083', day: 29, time: '15:31', title: 'Partition A reconnected', kind: 'Recovery', source: 2, outcome: 'Restored' },
  { id: 'EVT-1082', day: 29, time: '12:06', title: 'Trip update rolled back', kind: 'Transaction', source: 2, outcome: 'Rolled back' },
  { id: 'EVT-1081', day: 26, time: '09:13', title: 'Trip insert replicated', kind: 'Replication', source: 3, destination: 1, outcome: 'Succeeded' },
  { id: 'EVT-1080', day: 14, time: '09:30', title: 'Trip insert replicated', kind: 'Replication', source: 2, destination: 1, outcome: 'Succeeded' },
  { id: 'EVT-1079', day: 12, time: '10:05', title: 'Trip records queried', kind: 'Transaction', source: 1, outcome: 'Committed' },
]

const centralVolumes = [3, 3, 4, 3, 4, 6, 5, 4, 4, 5, 5, 7, 6, 8, 5, 6, 7, 13, 10, 8, 11, 16, 12, 12, 18, 15, 16, 24, 33, 20]
let activeScenario = scenarios[0]
let scenarioStartedAt = Date.now()
let trips: Trip[] = [...seedTrips]
let nextTripId = 100001

// This timeline supplies UI preview states. Real link events will come from the backend.
function demoLinks(status: Partial<Record<NodeId, NodeStatus>>, now: number): ReplicationLink[] {
  const step = Math.floor((now - scenarioStartedAt) / 8_000)
  return ([2, 3] as const).map((partition) => {
    if (status[1] === 'Offline') {
      return { partition, source: partition, destination: 1, state: 'Blocked' }
    }
    if (status[partition] === 'Offline') {
      return { partition, source: 1, destination: partition, state: 'Blocked' }
    }
    if (status[partition] === 'Recovering') {
      return { partition, source: 1, destination: partition, state: 'Catching up', eventId: `${scenarioStartedAt}-${partition}-${step}` }
    }
    const phase = (step + partition - 2) % 4
    const outbound = phase === 1 || phase === 3
    const direction = { source: outbound ? 1 : partition, destination: outbound ? partition : 1 } as const
    return phase === 2
      ? { partition, ...direction, state: 'Idle' }
      : { partition, ...direction, state: 'Replicating', eventId: `${scenarioStartedAt}-${partition}-${step}` }
  })
}

export const taxiService = {
  async getCluster() {
    const status: Partial<Record<NodeId, NodeStatus>> = activeScenario.status
    const now = Date.now()
    return {
      nodes: nodes.map((node) => ({ ...node, status: status[node.id] ?? 'Online' })),
      links: demoLinks(status, now),
      scenario: activeScenario.id,
      refreshedAt: new Date(now).toISOString(),
    }
  },

  async getNodeOverview(nodeId: NodeId, start: number, end: number) {
    const series = centralVolumes.slice(start - 1, end).map((volume, index) => {
      const day = start + index
      const scale = nodeId === 1 ? 1 : nodeId === 2 ? 0.55 : 0.72
      const transactions = Math.round(volume * scale)
      const failures = nodeId === 2 && day === 29 ? 1 : 0
      return { day, transactions, failures, replications: Math.floor(transactions * 0.65) }
    })
    return {
      series,
      transactions: series.reduce((sum, point) => sum + point.transactions, 0),
      replications: series.reduce((sum, point) => sum + point.replications, 0),
      failures: series.reduce((sum, point) => sum + point.failures, 0),
      activity: activity.filter((event) => event.day >= start && event.day <= end &&
        (event.source === nodeId || event.destination === nodeId)),
    }
  },

  async getActivity() {
    return activity
  },

  async setScenario(id: string) {
    const scenario = scenarios.find((option) => option.id === id)
    if (!scenario) throw new Error('This scenario is unavailable.')
    activeScenario = scenario
    scenarioStartedAt = Date.now()
  },

  async getTrips() {
    return trips
  },

  async saveTrip(input: TripInput, id?: number) {
    if (id === undefined) {
      trips = [...trips, { ...input, trip_id: nextTripId++ }]
      return
    }
    if (!trips.some((trip) => trip.trip_id === id)) throw new Error('This trip no longer exists.')
    trips = trips.map((trip) => trip.trip_id === id ? { ...input, trip_id: id } : trip)
  },

  async deleteTrip(id: number) {
    trips = trips.filter((trip) => trip.trip_id !== id)
  },
}

export function parseNodeId(value: string | null): NodeId {
  if (value === '2') return 2
  if (value === '3') return 3
  return 1
}

export const countFormat = new Intl.NumberFormat('en-US')

export function formatPickupDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date)
}
