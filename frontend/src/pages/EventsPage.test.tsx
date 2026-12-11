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
