import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, MapPin, Search, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { listEvents, type EventFilters } from '@/api/events'
import type { Event } from '@/api/types'
import { BookingDialog } from '@/components/events/BookingDialog'
import { errorMessage } from '@/api/client'
import { formatDate, formatMoney } from '@/lib/format'

const emptyFilters: EventFilters = { name: '', venue: '', category: '', fromDate: '', toDate: '', minPrice: '', maxPrice: '' }
export function EventsPage() {
  const [draft, setDraft] = useState<EventFilters>(emptyFilters)
  const [filters, setFilters] = useState<EventFilters>(emptyFilters)
  const [selected, setSelected] = useState<Event | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(timer) }, [])
  const { data: events = [], isLoading, isError, error, refetch } = useQuery({ queryKey: ['events', filters], queryFn: () => listEvents(filters) })
  function apply(event: React.FormEvent) {
    event.preventDefault()
    const next = { ...draft }
    if (next.fromDate) next.fromDate = new Date(`${next.fromDate}T00:00:00`).toISOString()
    if (next.toDate) next.toDate = new Date(`${next.toDate}T23:59:59.999`).toISOString()
    setFilters(next)
  }
  function clear() { setDraft(emptyFilters); setFilters(emptyFilters) }
  function field(name: keyof EventFilters, label: string, type = 'text', placeholder = '') {
    return <div className="field"><Label htmlFor={name}>{label}</Label><Input id={name} type={type} min={name === 'minPrice' || name === 'maxPrice' ? '0' : undefined} step={type === 'number' ? '.01' : undefined} placeholder={placeholder} value={draft[name] ?? ''} onChange={(e) => setDraft({ ...draft, [name]: e.target.value })} /></div>
  }
  return <div className="container py-12 sm:py-18">
    <div className="max-w-3xl"><p className="eyebrow">What's on</p><h1 className="page-title mt-4">Good things are happening.</h1><p className="muted text-lg mt-5">Find your next concert, conference, match, or night at the theatre.</p></div>
    <form onSubmit={apply} className="surface mt-12 p-5 sm:p-7" aria-label="Search events">
      <div className="flex items-center gap-2 mb-5"><Search size={18} aria-hidden="true" /><h2 className="font-semibold">Find an event</h2></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{field('name', 'Name', 'text', 'Search by name')}{field('venue', 'Venue', 'text', 'City or venue')}{field('category', 'Category', 'text', 'Concert, conference…')}{field('fromDate', 'From date', 'date')}{field('toDate', 'To date', 'date')}<div className="grid grid-cols-2 gap-3">{field('minPrice', 'Min price', 'number', '₹')}{field('maxPrice', 'Max price', 'number', '₹')}</div></div>
      <div className="flex gap-3 mt-6"><Button type="submit">Apply filters <ArrowRight size={16} aria-hidden="true" /></Button><Button type="button" variant="outline" onClick={clear}>Clear</Button></div>
    </form>
    <div className="flex items-baseline justify-between mt-14 mb-5"><h2 className="text-2xl font-semibold tracking-tight">Upcoming events</h2><span className="text-sm muted">{!isLoading && !isError ? `${events.length} found` : ''}</span></div>
    {isLoading && <p role="status" className="page-state">Finding events…</p>}
    {isError && <div role="alert" className="surface p-6"><p>{errorMessage(error)}</p><Button className="mt-3" variant="outline" onClick={() => refetch()}>Try again</Button></div>}
    {!isLoading && !isError && events.length === 0 && <div className="surface p-12 text-center"><h3 className="text-xl font-semibold">No events found</h3><p className="muted mt-2">Try another search or come back soon.</p></div>}
    <div className="grid gap-4">{events.map((event) => <article key={event.id} className="surface p-5 sm:p-7 grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] items-center">
      <div className="min-w-0"><p className="eyebrow">{event.category} · {event.eventCode}</p><h3 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-2 break-words">{event.name}</h3><div className="flex flex-wrap gap-x-5 gap-y-2 mt-4 text-sm muted"><span className="inline-flex items-center gap-2"><CalendarDays size={16} aria-hidden="true" />{formatDate(event.startsAt)}</span><span className="inline-flex items-center gap-2"><MapPin size={16} aria-hidden="true" />{event.venue}</span></div></div>
      <div className="sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-3"><div><p className="text-xs muted">From</p><p className="font-semibold text-xl tabular-nums">{formatMoney(event.ticketPrice)}</p><p className="text-xs muted">{event.availableSeats === 0 ? 'Sold out' : `${event.availableSeats} seats left`}</p></div><Button disabled={event.availableSeats === 0 || new Date(event.startsAt).getTime() <= now} onClick={() => setSelected(event)}>{event.availableSeats === 0 ? 'Sold out' : 'Book tickets'}</Button></div>
    </article>)}</div>
    {selected && <BookingDialog event={selected} open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null) }} />}
  </div>
}
