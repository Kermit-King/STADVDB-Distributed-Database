import { useQuery } from '@tanstack/react-query'
import { taxiService } from './mock-service'

export const clusterQueryKey = ['cluster'] as const

export function useCluster(refetchInterval: number | false = 15_000) {
  return useQuery({ queryKey: clusterQueryKey, queryFn: taxiService.getCluster, refetchInterval, refetchOnWindowFocus: refetchInterval !== false })
}
