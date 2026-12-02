import { useQuery } from '@tanstack/react-query'
import { taxiService } from './mock-service'

import { demoMode, taxiApi } from './taxi-api'

export const clusterQueryKey = ['cluster'] as const

export function useCluster(refetchInterval: number | false = 15_000, allowLive = false) {
  const live = allowLive && !demoMode
  return useQuery({ queryKey: live ? ['cluster-live'] : clusterQueryKey, queryFn: ({ signal }) => live ? taxiApi.getCluster(signal) : taxiService.getCluster(), refetchInterval, refetchOnWindowFocus: refetchInterval !== false })
}
