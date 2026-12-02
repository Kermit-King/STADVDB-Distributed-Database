import { useEffect, useState } from 'react'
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

const eventDateOptions = {
  month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23',
} as const
const utcTime = new Intl.DateTimeFormat('en-GB', { ...eventDateOptions, timeZone: 'UTC' })
const philippineTime = new Intl.DateTimeFormat('en-GB', { ...eventDateOptions, timeZone: 'Asia/Manila' })
const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function EventTime({ timestamp }: { timestamp: string }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const iso = timestamp.replace(' ', 'T')
  const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`)
  if (Number.isNaN(date.getTime())) return <span>{timestamp}</span>
  const minutes = Math.trunc((date.getTime() - now) / 60_000)
  const absolute = Math.abs(minutes)
  const age = absolute >= 1440 ? relativeTime.format(Math.trunc(minutes / 1440), 'day')
    : absolute >= 60 ? relativeTime.format(Math.trunc(minutes / 60), 'hour')
      : relativeTime.format(minutes, 'minute')
  return <time dateTime={date.toISOString()} className="event-time">
    <span>{utcTime.format(date)} UTC</span><span>{philippineTime.format(date)} PHT ({age})</span>
  </time>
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
              <div className="event-outcome"><span>{event.outcome}</span><small>{event.timestamp ? <EventTime timestamp={event.timestamp} /> : `Jun ${event.day}, ${event.time}`}</small></div>
            </li>
          ))}
        </ul>
      ) : <p className="empty-state">No events in this view.</p>}
    </section>
  )
}
