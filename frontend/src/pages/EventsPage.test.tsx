import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EventsPage } from './EventsPage'

const listEvents = vi.fn()
vi.mock('@/api/events', () => ({ listEvents: (...args: unknown[]) => listEvents(...args) }))

beforeEach(() => { listEvents.mockReset(); listEvents.mockResolvedValue([]) })
function show() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><EventsPage /></QueryClientProvider>) }

it('sends applied filters to server search and clears them', async () => {
  show()
  await waitFor(() => expect(listEvents).toHaveBeenCalled())
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Tech' } })
  fireEvent.click(screen.getByRole('button', { name: /Apply filters/ }))
  await waitFor(() => expect(listEvents).toHaveBeenCalledWith(expect.objectContaining({ name: 'Tech' })))
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
  await waitFor(() => expect(listEvents).toHaveBeenLastCalledWith(expect.objectContaining({ name: '' })))
})

it('shows an empty result without inventing events', async () => {
  show()
  expect(await screen.findByText('No events found')).toBeInTheDocument()
})

it('lets users quickly filter upcoming events by popular category', async () => {
  show()

  const conference = screen.getByRole('button', { name: 'Conference' })
  fireEvent.click(conference)

  await waitFor(() => expect(listEvents).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'conference' })))
  expect(conference).toHaveAttribute('aria-pressed', 'true')
})

it('shows popular searches below the search form and dismisses them together', async () => {
  show()
  const popular = screen.getByRole('group', { name: 'Popular event categories' })
  const searchForm = screen.getByRole('form', { name: 'Search events' })
  expect(searchForm).not.toContainElement(popular)
  expect(popular).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Dismiss popular searches' }))
  expect(screen.queryByRole('group', { name: 'Popular event categories' })).not.toBeInTheDocument()
})

it('lays event cards out in a responsive multi-column results grid', async () => {
  listEvents.mockResolvedValue([
    { id: 'event-1', eventCode: 'CONCERT-1', name: 'Summer Concert', venue: 'Park', category: 'concert', startsAt: '2030-06-01T18:00:00.000Z', ticketPrice: '20.00', availableSeats: 12 },
    { id: 'event-2', eventCode: 'PLAY-1', name: 'Opening Night', venue: 'Theatre', category: 'theatre', startsAt: '2030-06-02T18:00:00.000Z', ticketPrice: '15.00', availableSeats: 20 },
  ])
  show()

  expect(await screen.findByRole('heading', { name: 'Summer Concert' })).toBeInTheDocument()
  const results = await screen.findByRole('region', { name: 'Event results' })
  expect(results).toHaveClass('grid-cols-1', 'sm:grid-cols-2', 'xl:grid-cols-3')
  expect(screen.getByRole('heading', { name: 'Opening Night' })).toBeInTheDocument()
})
