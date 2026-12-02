import { useLayoutEffect, useRef, useState } from 'react'
import { Database } from 'lucide-react'
import { countFormat } from '@/data/mock-service'
import type { NodeId, ReplicationLink, taxiService } from '@/data/mock-service'

type DemoNode = Awaited<ReturnType<typeof taxiService.getCluster>>['nodes'][number]
type ClusterNode = Omit<DemoNode, 'recordCount'> & { recordCount: number | null }

function describeLink(link: ReplicationLink) {
  return link.state === 'Idle'
    ? `The link between Node 1 and Node ${link.partition} is idle.`
    : `Node ${link.source} to Node ${link.destination}. ${link.state}.`
}

function linkTone(state: ReplicationLink['state']) {
  if (state === 'Blocked') return 'blocked'
  if (state === 'Catching up') return 'catching-up'
  return state === 'Replicating' ? 'active' : 'idle'
}

type Point = { x: number; y: number }
type Connector = { partition: 2 | 3; start: Point; control1: Point; control2: Point; end: Point }

function connectorPath({ start, control1, control2, end }: Connector, reverse = false) {
  const [from, first, second, to] = reverse ? [end, control2, control1, start] : [start, control1, control2, end]
  return `M${from.x} ${from.y} C${first.x} ${first.y} ${second.x} ${second.y} ${to.x} ${to.y}`
}

export function NodeTopology({ nodes, links, selected, onSelect, animate }: {
  nodes: ClusterNode[];
  links: ReplicationLink[];
  selected: NodeId;
  onSelect: (id: NodeId) => void;
  animate: boolean;
}) {
  const layout = useRef<HTMLElement>(null)
  const cards = useRef<Partial<Record<NodeId, HTMLButtonElement | null>>>({})
  const [connectors, setConnectors] = useState<Connector[]>([])

  useLayoutEffect(() => {
    const panel = layout.current
    const central = cards.current[1]
    const left = cards.current[2]
    const right = cards.current[3]
    if (!panel || !central || !left || !right) return

    function measure() {
      if (!panel || !central || !left || !right) return
      const bounds = panel.getBoundingClientRect()
      const root = central.getBoundingClientRect()
      setConnectors(([2, 3] as const).map((partition) => {
        const side = partition === 2 ? -1 : 1
        const fragment = (partition === 2 ? left : right).getBoundingClientRect()
        const start = { x: (side === -1 ? root.left : root.right) - bounds.left, y: root.top - bounds.top + root.height * 0.62 }
        const end = { x: fragment.left - bounds.left + fragment.width / 2, y: fragment.top - bounds.top }
        const span = Math.max(32, Math.abs(end.x - start.x))
        const control1 = { x: start.x + side * span * 0.72, y: start.y }
        const control2 = { x: end.x, y: end.y - (end.y - start.y) * 0.58 }
        return { partition, start, control1, control2, end }
      }))
    }

    measure()
    const observer = new ResizeObserver(measure)
    for (const element of [panel, central, left, right]) observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={layout} className="topology" aria-label="Database topology">
      <p className="sr-only">{links.map(describeLink).join(' ')}</p>
      <div className="topology-art" aria-hidden="true" />
      <svg className="topology-connections" aria-hidden="true">
        {connectors.map((connector) => {
          const link = links.find(({ partition }) => partition === connector.partition)
          const transferring = link?.state === 'Replicating' || link?.state === 'Catching up'
          return <g key={connector.partition} data-link-state={link && linkTone(link.state)}>
            <path className="connector-line" d={connectorPath(connector)} />
            <circle className="connector-port" cx={connector.start.x} cy={connector.start.y} r="3" />
            <circle className="connector-port" cx={connector.end.x} cy={connector.end.y} r="3" />
            {transferring && <path
              className={animate && link.eventId ? 'connector-flow connector-flow--running' : 'connector-flow'}
              d={connectorPath(connector, link.source !== 1)}
              pathLength="100"
            />}
          </g>
        })}
      </svg>
      {nodes.map((node) => (
        <button key={node.id} ref={(element) => { cards.current[node.id] = element }} className={`node-card node-card--${node.id}`} type="button" aria-pressed={node.id === selected} onClick={() => onSelect(node.id)}>
          <span className="node-icon"><Database size={23} strokeWidth={1.65} aria-hidden="true" /></span>
          <span className="node-information">
            <span className="node-name">Node {node.id}</span>
            <span className="node-count">{node.recordCount === null ? 'Count unavailable' : `${countFormat.format(node.recordCount)} records`}</span>
            <span className="node-coverage" title="Configured pickup coverage">{node.coverage}</span>
          </span>
          <span className="node-availability-dot" data-status={node.status} title={node.status}><span className="sr-only">{node.status}</span></span>
        </button>
      ))}
    </section>
  )
}

