import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { PageHeading } from '@/components/dashboard-ui'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { countFormat, formatPickupDate, taxiService } from '@/data/mock-service'
import type { Trip, TripInput } from '@/data/mock-service'

import { demoMode, taxiApi } from '@/data/taxi-api'

const boroughs = ['Bronx', 'Brooklyn', 'EWR', 'Manhattan', 'Queens', 'Staten Island', 'Unknown']
const paymentMethods = ['Credit Card', 'Cash', 'Flex Fare', 'No Charge', 'Dispute', 'Voided Trip', 'Unknown']
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const features = tableFeatures({})
const column = createColumnHelper<typeof features, Trip>()
const columns = column.columns([
  column.accessor('trip_id', { header: 'Trip ID', cell: ({ getValue }) => <strong>#{countFormat.format(getValue())}</strong> }),
  column.accessor('pickup_date', { header: 'Pickup date', cell: ({ getValue }) => formatPickupDate(getValue()) }),
  column.accessor('pickup_borough', { header: 'Borough' }),
  column.accessor('payment_method', { header: 'Payment method' }),
  column.accessor('total_amount', { header: 'Total amount', cell: ({ getValue }) => money.format(Number(getValue())) }),
  column.accessor('trip_distance', { header: 'Distance', cell: ({ getValue }) => `${Number(getValue()).toFixed(2)} mi` }),
])
const pageSize = 10
const tripsQueryKey = ['trips'] as const
type TripDialog = { mode: 'add' } | { mode: 'edit' | 'delete'; trip: Trip }

function TripTable({ rows, onAction }: { rows: Trip[]; onAction: (action: TripDialog) => void }) {
  const table = useTable({ features, columns, data: rows, getRowId: (trip) => String(trip.trip_id) })
  return (
    <div className="table-scroll">
      <table className="data-table" aria-label="Trip records">
        <thead>{table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => <th key={header.id} scope="col"><table.FlexRender header={header} /></th>)}
            <th scope="col" className="table-actions">Actions</th>
          </tr>
        ))}</thead>
        <tbody>{table.getRowModel().rows.map((row) => (
          <tr key={row.id}>
            {row.getAllCells().map((cell) => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}
            <td><div className="table-actions">
              <Button variant="ghost" size="icon-sm" aria-label={`Edit trip ${row.id}`} onClick={() => onAction({ mode: 'edit', trip: row.original })}><Pencil /></Button>
              <Button variant="ghost" size="icon-sm" aria-label={`Delete trip ${row.id}`} onClick={() => onAction({ mode: 'delete', trip: row.original })}><Trash2 /></Button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function TripFields({ trip }: { trip?: Trip }) {
  return (
    <div className="trip-form-fields">
      <label>Pickup date<input name="pickup_date" type="date" defaultValue={trip?.pickup_date} disabled={!demoMode && Boolean(trip)} required /></label>
      <label>Borough<select name="pickup_borough" defaultValue={trip?.pickup_borough ?? ''} required>
        <option value="" disabled>Select borough</option>
        {boroughs.map((borough) => <option key={borough}>{borough}</option>)}
      </select></label>
      <label>Payment method<select name="payment_method" defaultValue={trip?.payment_method ?? ''} required>
        <option value="" disabled>Select payment</option>
        {paymentMethods.map((method) => <option key={method}>{method}</option>)}
      </select></label>
      <div className="trip-form-numbers">
        <label>Total amount (USD)<input name="total_amount" type="number" step="0.01" min={demoMode ? 0 : 0.01} max={demoMode ? 99999999.99 : 999.99} defaultValue={trip?.total_amount} required /></label>
        <label>Distance (mi)<input name="trip_distance" type="number" step="0.01" min={demoMode ? 0 : 0.01} max={demoMode ? 999999.99 : 199.99} defaultValue={trip?.trip_distance} required /></label>
      </div>
    </div>
  )
}

export function TripsPage() {
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<TripDialog | null>(null)
  const [feedback, setFeedback] = useState('')
  const lastTrigger = useRef<HTMLElement | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const queryClient = useQueryClient()
  const term = params.get('q') ?? ''
  const searchId = term.replace(/[,#]/g, '').trim()
  const tripId = /^[1-9]\d*$/.test(searchId) && Number.isSafeInteger(Number(searchId)) ? Number(searchId) : undefined
  const invalidId = !demoMode && Boolean(term.trim()) && tripId === undefined
  const borough = params.get('borough') ?? ''
  const payment = params.get('payment') ?? ''
  const date = params.get('date') ?? ''
  const requestedPage = Number(params.get('page') ?? 1)
  const livePage = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(requestedPage, 100_001)) : 1
  const filters = { tripId, borough, paymentMethod: payment, pickupDate: date, limit: pageSize, offset: (livePage - 1) * pageSize }
  const query = useQuery({
    queryKey: demoMode ? tripsQueryKey : [...tripsQueryKey, filters],
    queryFn: async ({ signal }) => demoMode
      ? { trips: await taxiService.getTrips(), hasMore: false }
      : taxiApi.listTrips(filters, signal),
    enabled: !invalidId,
    retry: false,
  })
  const matches = useMemo(() => {
    if (!demoMode) return query.data?.trips ?? []
    const search = term.trim().toLowerCase()
    return (query.data?.trips ?? []).filter((trip) =>
      (!search || (searchId !== '' && String(trip.trip_id).includes(searchId)) || trip.pickup_borough.toLowerCase().includes(search)) &&
      (!borough || trip.pickup_borough === borough) && (!payment || trip.payment_method === payment) &&
      (!date || trip.pickup_date === date))
  }, [query.data, term, searchId, borough, payment, date])
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize))
  const page = demoMode ? Math.min(livePage, pageCount) : livePage
  const start = (page - 1) * pageSize
  const rows = demoMode ? matches.slice(start, start + pageSize) : matches

  const mutation = useMutation({
    mutationFn: async ({ action, input }: { action: TripDialog; input?: TripInput }) => {
      if (action.mode === 'delete') {
        if (!demoMode) return taxiApi.deleteTrip(action.trip.trip_id)
        return taxiService.deleteTrip(action.trip.trip_id)
      }
      if (!input) throw new Error('Enter the trip details.')
      if (!demoMode) return taxiApi.saveTrip(input, action.mode === 'edit' ? action.trip.trip_id : undefined)
      return taxiService.saveTrip(input, action.mode === 'edit' ? action.trip.trip_id : undefined)
    },
    onSuccess: async (result, { action }) => {
      await queryClient.invalidateQueries({ queryKey: tripsQueryKey })
      await queryClient.invalidateQueries({ queryKey: ['node-summary'] })
      await queryClient.invalidateQueries({ queryKey: ['recovery-logs'] })
      setDialog(null)
      if (!demoMode) {
        const pending = result?.meta.pendingRecoveryNodes ?? []
        const message = action.mode === 'delete' ? 'Trip deleted.' : 'Trip saved.'
        setFeedback(pending.length ? `${message} Recovery pending on node ${pending.join(', ')}.` : message)
        if (action.mode === 'add' && result?.trip) setParams({ q: String(result.trip.trip_id) })
        if (action.mode === 'delete' && rows.length === 1) {
          if (page > 1) updateFilter('page', String(page - 1))
          else if (tripId !== undefined) updateFilter('q', '')
        }
        return
      }
      setFeedback(action.mode === 'delete' ? 'Trip deleted from the demo.' : action.mode === 'add' ? 'Trip added to the demo.' : 'Trip updated in the demo.')
    },
  })

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: key === 'q' })
  }

  function openDialog(action: TripDialog) {
    lastTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    mutation.reset()
    setFeedback('')
    setDialog(action)
  }

  function submitTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dialog || mutation.isPending) return
    if (dialog.mode === 'delete') {
      mutation.mutate({ action: dialog })
      return
    }
    const form = new FormData(event.currentTarget)
    mutation.mutate({ action: dialog, input: {
      pickup_date: String(form.get('pickup_date')),
      pickup_borough: String(form.get('pickup_borough')),
      payment_method: String(form.get('payment_method')),
      total_amount: Number(form.get('total_amount')).toFixed(2),
      trip_distance: Number(form.get('trip_distance')).toFixed(2),
    } })
  }

  const dialogTitle = dialog?.mode === 'delete' ? 'Delete trip' : dialog?.mode === 'edit' ? 'Edit trip' : 'Add trip'

  return (
    <div className="inner-page">
      <PageHeading title="Trips" description="Browse and manage NYC taxi trips." showDemoLabel={demoMode}>
        <Button ref={addButton} size="lg" onClick={() => openDialog({ mode: 'add' })}><Plus /> Add trip</Button>
      </PageHeading>
      <div role="status" className={feedback ? 'save-feedback' : 'sr-only'}>{feedback}</div>
      <section className="panel trips-panel" aria-label="Manage trips">
        <div className="table-toolbar">
          <label className="table-search"><Search size={16} aria-hidden="true" /><input aria-label={demoMode ? 'Search by trip ID or borough' : 'Search by trip ID'} type="search" placeholder={demoMode ? 'Search by ID or borough' : 'Search by trip ID'} value={term} onChange={(event) => updateFilter('q', event.target.value)} /></label>
          <select aria-label="Filter by borough" value={borough} onChange={(event) => updateFilter('borough', event.target.value)}>
            <option value="">All boroughs</option>{boroughs.map((option) => <option key={option}>{option}</option>)}
          </select>
          <select aria-label="Filter by payment method" value={payment} onChange={(event) => updateFilter('payment', event.target.value)}>
            <option value="">All payments</option>{paymentMethods.map((option) => <option key={option}>{option}</option>)}
          </select>
          <input aria-label="Filter by pickup date" type="date" value={date} onChange={(event) => updateFilter('date', event.target.value)} />
          {(term || borough || payment || date) && <Button variant="ghost" onClick={() => setParams({})}>Clear filters</Button>}
        </div>
        {invalidId && <p className="empty-state">Enter a valid trip ID.</p>}
        {query.isLoading && <p className="empty-state" role="status">Loading trips…</p>}
        {!invalidId && query.isError && <p className="empty-state" role="alert">{query.error.message} <button className="text-action" onClick={() => void query.refetch()}>Try again</button></p>}
        {!invalidId && query.isSuccess && (rows.length ? <TripTable rows={rows} onAction={openDialog} /> : <p className="empty-state">No trips match these filters.</p>)}
        {!invalidId && (query.isSuccess || page > 1) && <div className="pagination">
          <span>{matches.length ? `${start + 1}–${start + rows.length}${demoMode ? ` of ${matches.length}` : ''} trips` : '0 trips'}</span>
          <div>
            <Button variant="outline" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => updateFilter('page', String(page - 1))}><ChevronLeft /></Button>
            <span>Page {page}{demoMode && ` of ${pageCount}`}</span>
            <Button variant="outline" size="icon" aria-label="Next page" disabled={demoMode ? page >= pageCount : !query.data?.hasMore || page >= 100_001} onClick={() => updateFilter('page', String(page + 1))}><ChevronRight /></Button>
          </div>
        </div>}
      </section>
      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open && !mutation.isPending) setDialog(null) }}>
        <DialogContent className="trip-dialog" showCloseButton={!mutation.isPending} onCloseAutoFocus={(event) => {
          event.preventDefault()
          const target = lastTrigger.current?.isConnected ? lastTrigger.current : addButton.current
          target?.focus()
        }}>
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>{!demoMode ? (dialog?.mode === 'delete' ? 'Delete this trip from the database?' : 'Changes are sent to the database.') : dialog?.mode === 'delete' ? `Remove trip #${countFormat.format(dialog.trip.trip_id)} from this demo?` : 'Changes apply to your current demo session.'}</DialogDescription>
          </DialogHeader>
          {dialog && <form className="trip-dialog-form" onSubmit={submitTrip}>
            {dialog.mode !== 'delete' && <TripFields trip={dialog.mode === 'edit' ? dialog.trip : undefined} />}
            {mutation.isError && <p role="alert" className="form-error">{mutation.error.message}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" autoFocus={dialog.mode === 'delete'} disabled={mutation.isPending} onClick={() => setDialog(null)}>Cancel</Button>
              <Button type="submit" variant={dialog.mode === 'delete' ? 'destructive' : 'default'} disabled={mutation.isPending}>
                {mutation.isPending ? 'Saving…' : dialog.mode === 'delete' ? 'Delete trip' : 'Save trip'}
              </Button>
            </DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>
    </div>
  )
}
