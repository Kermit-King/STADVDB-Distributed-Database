import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { CalendarDays, ChevronDown, Pause, Play, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ActivityList, NodeAvailability, PageHeading, Status } from '@/components/dashboard-ui'
import { NodeTopology } from '@/components/node-topology'
import { useCluster } from '@/data/cluster-query'
import { countFormat, parseNodeId, periods, taxiService } from '@/data/mock-service'

import { demoMode, taxiApi } from '@/data/taxi-api'

type TrendPoint = { transactions: number; replications: number; successRate: number | null }
type TrendKey = keyof TrendPoint

function MetricTrend({ series, valueKey, label }: { series: TrendPoint[]; valueKey: TrendKey; label: string }) {
  return (
    <div className="metric-graph" role="img" aria-label={`Daily ${label.toLowerCase()} in the selected period`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={series} margin={{ top: 2, right: 2, bottom: 2, left: 2 }} accessibilityLayer={false}>
          <YAxis hide domain={valueKey === 'successRate' ? [0, 100] : [0, 'dataMax']} />
          <Line dataKey={valueKey} type="linear" dot={false} stroke="#2168f3" strokeWidth={1.3} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function OverviewPage() {
  const [params, setParams] = useSearchParams()
  const [playing, setPlaying] = useState(true)
  const selected = parseNodeId(params.get('node'))
  const period = periods.find(({ id }) => id === params.get('period')) ?? periods[0]
  const cluster = useCluster(!demoMode || playing ? 4_000 : false, true)
  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10))
  useEffect(() => {
    if (demoMode) return
    const timer = window.setInterval(() => setToday(new Date().toISOString().slice(0, 10)), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const liveDays = params.get('days') === '30' ? 30 : 7
  const from = new Date(Date.parse(today) - (liveDays - 1) * 86_400_000).toISOString().slice(0, 10)
  const overview = useQuery({
    queryKey: ['node-overview', selected, demoMode ? period.id : from, today],
    queryFn: async ({ signal }) => {
      if (!demoMode) return taxiApi.getMetrics(selected, from, today, signal)
      const demo = await taxiService.getNodeOverview(selected, period.start, period.end)
      return { ...demo, servingNode: null, series: demo.series.map((point) => ({ ...point, day: `2026-06-${String(point.day).padStart(2, '0')}` })) }
    },
    refetchInterval: demoMode ? false : 10_000,
    placeholderData: keepPreviousData,
  })
  const summary = useQuery({
    queryKey: ['node-summary'],
    queryFn: ({ signal }) => taxiApi.getNodeSummary(signal),
    enabled: !demoMode,
    refetchInterval: 15_000,
  })
  const nodes = cluster.data?.nodes.map((node) => ({
    ...node,
    recordCount: demoMode ? node.recordCount : summary.data?.nodes.find(({ nodeId }) => nodeId === node.id)?.recordCount ?? null,
  }))
  const node = nodes?.find(({ id }) => id === selected)
  const centralRecords = nodes?.find(({ id }) => id === 1)?.recordCount ?? 0
  const healthierNodes = cluster.data?.nodes.filter(({ status }) => status === 'Online').length
  const data = overview.data
  const refreshedAt = cluster.data ? new Date(cluster.data.refreshedAt) : null
  const formatDay = (day: string) => new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

  function changeFilter(key: 'node' | 'period' | 'days', value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next)
  }

  const recordShare = node?.recordCount != null && centralRecords > 0 ? node.recordCount / centralRecords : 0
  const trends = data?.series.map(({ transactions, failures, replications }) => ({
    transactions,
    replications,
    successRate: transactions ? (1 - failures / transactions) * 100 : null,
  })) ?? []
  const metrics = [
    { label: 'Transactions', value: data ? countFormat.format(data.transactions) : '—', trend: 'transactions' },
    { label: 'Replications', value: data ? countFormat.format(data.replications) : '—', trend: 'replications' },
    { label: 'Success rate', value: data?.transactions ? `${((1 - data.failures / data.transactions) * 100).toLocaleString('en-US', { maximumFractionDigits: 1 })}%` : '—', trend: 'successRate' },
  ] as const

  return (
    <div className="overview">
      <PageHeading title="Overview" description="Distributed NYC taxi trip database" showDemoLabel={false}>
        {cluster.isError && <Status tone="warning">Health check unavailable</Status>}
        {!cluster.isError && healthierNodes !== undefined && (healthierNodes === 3
          ? <Status>System online</Status>
          : <Status tone={healthierNodes === 0 ? "error" : "warning"}>{healthierNodes === 0 ? "All nodes offline" : `${healthierNodes} of 3 nodes online`}</Status>)}
        {refreshedAt && <time className="refresh-time" dateTime={refreshedAt.toISOString()}>Updated {refreshedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>}
        {demoMode && <button type="button" className="playback-button" onClick={() => setPlaying((wasPlaying) => !wasPlaying)}>
          {playing ? <><Pause size={14} aria-hidden="true" /> Pause demo</> : <><Play size={14} aria-hidden="true" /> Resume demo</>}
        </button>}
        <button type="button" className="icon-button" title="Refresh node status" aria-label="Refresh node status" disabled={cluster.isFetching || summary.isFetching} onClick={() => { void cluster.refetch(); if (!demoMode) { void summary.refetch(); void overview.refetch() } }}>
          <RefreshCw size={17} className={cluster.isFetching ? 'refreshing' : undefined} aria-hidden="true" />
        </button>
      </PageHeading>
      {cluster.isError && <p className="panel empty-state" role="alert">Unable to refresh node status. Use the refresh button to try again.</p>}
      {cluster.data && nodes ? (
        <NodeTopology nodes={nodes} links={cluster.data.links} animate={playing} selected={selected} onSelect={(id) => changeFilter('node', String(id))} />
      ) : cluster.isPending && <p className="panel empty-state" role="status">Loading nodes…</p>}

      {!demoMode && data?.servingNode && <p className="demo-label">Activity recorded by Node {data.servingNode} · UTC</p>}
      {node && <section className="overview-details" aria-labelledby="node-details-title">
        <div className="details-heading">
          <div className="node-heading">
            <h2 id="node-details-title">Node {node.id}</h2>
            <span className="node-heading-status" role="group" aria-label="Current node state"><NodeAvailability status={node.status} /></span>
          </div>
          <label className="period-control">
            <CalendarDays size={17} aria-hidden="true" />
            <select aria-label="Transaction period" value={demoMode ? period.id : liveDays} onChange={(event) => changeFilter(demoMode ? 'period' : 'days', event.target.value)}>
              {demoMode ? periods.map((option) => <option key={option.id} value={option.id}>{option.label}</option>) : <><option value="7">Last 7 days</option><option value="30">Last 30 days</option></>}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
        </div>
        {overview.isPending && <p className="panel empty-state" role="status">Loading node activity…</p>}
        {overview.isError && <p className="panel empty-state" role="alert">{node.status === 'Offline'
          ? `Node ${node.id} is offline. Its activity is currently unavailable.`
          : 'Activity could not be loaded from the serving API.'}{' '}<button className="text-action" onClick={() => void overview.refetch()}>Try again</button></p>}
        {overview.isPlaceholderData && <span className="sr-only" role="status">Loading node activity…</span>}
        <div className={overview.isPlaceholderData ? 'overview-metrics-loading' : undefined}>
          <dl className="metrics">
            <div className="panel metric">
              <div><dt>Total records</dt><dd>{node.recordCount === null ? '—' : countFormat.format(node.recordCount)}</dd></div>
              {centralRecords > 0 && node.recordCount !== null && <svg className="metric-graph" viewBox="0 0 72 22" role="img" aria-label={`Record count is ${Math.round(recordShare * 100)}% of Node 1's count`}>
                <rect x="1" y="9" width="70" height="4" rx="2" fill="#e1e9f5" />
                <rect x="1" y="9" width={70 * Math.min(recordShare, 1)} height="4" rx="2" fill="#2168f3" />
              </svg>}
            </div>
            {metrics.map(({ label, value, trend }) => (
              <div key={label} className="panel metric">
                <div><dt>{label}</dt><dd>{value}</dd></div>
                {data && <MetricTrend label={label} series={trends} valueKey={trend} />}
              </div>
            ))}
          </dl>
          {data && <><section className="panel chart-panel" aria-labelledby="chart-title">
            <h3 id="chart-title">Transactions over time</h3>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={data.series} margin={{ top: 12, right: 18, bottom: 0, left: 0 }} accessibilityLayer>
                  <CartesianGrid vertical={false} stroke="#e9edf3" />
                  <XAxis dataKey="day" interval="preserveStartEnd" tickFormatter={formatDay} tickLine={false} axisLine={false} tickMargin={10} minTickGap={17} />
                  <YAxis width={32} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip labelFormatter={(day) => formatDay(String(day))} />
                  <Area name="Transactions" type="monotone" dataKey="transactions" stroke="#2168f3" strokeWidth={2.4} fill="#2168f3" fillOpacity={0.09} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
          <ActivityList events={data.activity.slice(0, 5)} showLink /></>}
        </div>
      </section>}
    </div>
  )
}
