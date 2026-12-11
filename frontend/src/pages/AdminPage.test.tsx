import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AdminPage } from './AdminPage'

const listEvents = vi.fn()
const addSeats = vi.fn()
vi.mock('@/api/events', () => ({ listEvents: (...args: unknown[]) => listEvents(...args), addSeats: (...args: unknown[]) => addSeats(...args), createEvent: vi.fn(), updateEvent: vi.fn(), deleteEvent: vi.fn() }))

beforeEach(() => {
  listEvents.mockReset()
  addSeats.mockReset()
  listEvents.mockResolvedValue([{ id: 'event-1', eventCode: 'TECH', name: 'Tech Night', venue: 'Delhi', category: 'conference', startsAt: '2030-01-01T12:00:00Z', ticketPrice: '499.99', availableSeats: 2, createdAt: '', updatedAt: '' }])
  addSeats.mockResolvedValue({})
})

it('rejects invalid seat increments before calling the API', async () => {
  render(<QueryClientProvider client={new QueryClient()}><AdminPage /></QueryClientProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Add seats' }))
  fireEvent.change(screen.getByLabelText('Seats to add'), { target: { value: '0' } })
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add seats' })).toBeDisabled()
  expect(addSeats).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Seats to add'), { target: { value: '3' } })
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add seats' }))
  await waitFor(() => expect(addSeats).toHaveBeenCalledWith('event-1', 3))
})
