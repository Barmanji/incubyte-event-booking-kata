import api from './client'
import type { Event, EventInput } from './types'

export type EventFilters = Partial<Record<'name' | 'venue' | 'category' | 'fromDate' | 'toDate' | 'minPrice' | 'maxPrice', string>>
export async function listEvents(filters?: EventFilters) {
  const path = filters && Object.values(filters).some(Boolean) ? '/events/search' : '/events'
  return (await api.get<{ events: Event[] }>(path, { params: filters })).data.events
}
export async function createEvent(input: EventInput & { availableSeats: number }) { return (await api.post<{ event: Event }>('/events', input)).data.event }
export async function updateEvent(id: string, input: EventInput) { return (await api.put<{ event: Event }>(`/events/${id}`, input)).data.event }
export async function deleteEvent(id: string) { await api.delete(`/events/${id}`) }
export async function addSeats(id: string, seats: number) { return (await api.post<{ event: Event }>(`/events/${id}/add-seats`, { seats })).data.event }
