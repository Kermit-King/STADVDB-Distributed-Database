import { nodes } from './mock-service'
import type { NodeId, NodeStatus, Trip, TripInput } from './mock-service'

export const demoMode = import.meta.env.VITE_DATA_MODE === 'demo'
const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${base}${path}`, options)
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    if (response.status === 500 && /^global(Read|Update|Delete) not implemented yet\b/.test(error?.message ?? '')) {
      throw new Error('This trip operation is still being implemented on the server.')
    }
    throw new Error(response.status < 500 && error?.message ? error.message : `API request failed (${response.status}).`)
  }
  return response.json()
}

type ApiTrip = Omit<Trip, 'total_amount' | 'trip_distance'> & { total_amount: number; trip_distance: number }
type TripResult = { trip: ApiTrip; meta: { pendingRecoveryNodes?: number[] } }

export function toDisplayTrip(trip: ApiTrip): Trip {
  return { ...trip, total_amount: String(trip.total_amount), trip_distance: String(trip.trip_distance) }
}

export const taxiApi = {
  async getCluster(signal?: AbortSignal) {
    const health = await request<{ nodes: Record<NodeId, { ok: boolean }> }>('/health', { signal })
    return {
      nodes: nodes.map((node): typeof node & { status: NodeStatus } => ({ ...node, status: health.nodes[node.id].ok ? 'Online' : 'Offline' })),
      links: [],
      scenario: 'live',
      refreshedAt: new Date().toISOString(),
    }
  },
  async findTrip(id: number, signal?: AbortSignal): Promise<Trip[]> {
    const { trip } = await request<TripResult>(`/api/trips/${id}`, { signal })
    return [toDisplayTrip(trip)]
  },
  saveTrip(input: TripInput, id?: number) {
    const { pickup_date, ...fields } = input
    const body = { ...fields, total_amount: Number(fields.total_amount), trip_distance: Number(fields.trip_distance) }
    return request<TripResult>(id === undefined ? '/api/trips' : `/api/trips/${id}`, {
      method: id === undefined ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id === undefined ? { ...body, pickup_date } : body),
    })
  },
  deleteTrip(id: number) {
    return request<{ meta: TripResult['meta']; trip?: never }>(`/api/trips/${id}`, { method: 'DELETE' })
  },
}
