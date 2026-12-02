import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import type { Activity, NodeStatus } from '@/data/mock-service'

export function PageHeading({ title, description, titleBadge, showDemoLabel = false, children }: {
  title: string
  description?: string
  titleBadge?: ReactNode
  showDemoLabel?: boolean
  children?: ReactNode
}) {
  return (
    <header className="page-heading">
      <div>
        <div className="page-heading-title"><h1>{title}</h1>{titleBadge}</div>
        {description && <p>{description}</p>}
      </div>
      <div className="heading-actions">
        {showDemoLabel && <span className="demo-label">Simulated data</span>}
        {children}
      </div>
    </header>
  )
}

export function Status({ children, tone = 'healthy' }: { children: ReactNode; tone?: 'healthy' | 'warning' | 'error' }) {
  return <span className={`status status--${tone}`}><span aria-hidden="true" />{children}</span>
}

export function NodeAvailability({ status }: { status: NodeStatus }) {
  const tone = status === 'Online' ? 'healthy' : status === 'Offline' ? 'error' : 'warning'
  return <Status tone={tone}>{status}</Status>
}

export function ActivityList({ events, showLink = false }: { events: Activity[]; showLink?: boolean }) {
  return (
    <section className="panel activity-panel" aria-labelledby="activity-title">
      <div className="section-heading">
        <h2 id="activity-title">{showLink ? 'Recent activity' : 'Event history'}</h2>
        {showLink && <Link to="/activity" className="inline-link">View activity logs <ArrowRight size={14} /></Link>}
      </div>
      {events.length ? (
        <ul className="event-list">
          {events.map((event) => (
            <li key={event.id}>
              <div><strong>{event.title}</strong><small>{event.kind}{event.timestamp ? ' · Recorded by' : ' ·'} Node {event.source}{event.destination && (event.timestamp ? ` · Target node ${event.destination}` : ` → Node ${event.destination}`)}</small></div>
              <div className="event-outcome"><span>{event.outcome}</span><small>{event.timestamp ? `${event.timestamp} UTC` : `Jun ${event.day}, ${event.time}`}</small></div>
            </li>
          ))}
        </ul>
      ) : <p className="empty-state">No events in this view.</p>}
    </section>
  )
}
