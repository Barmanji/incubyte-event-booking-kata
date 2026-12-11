import { expect, test } from '@playwright/test'

const user = { id: 'user-1', name: 'Example User', email: 'user@example.com', role: 'USER', createdAt: '', updatedAt: '' }
const event = { id: 'event-1', eventCode: 'TECH-2030', name: 'Technology Conference', venue: 'New Delhi', category: 'conference', startsAt: '2030-03-15T10:00:00.000Z', ticketPrice: '499.99', availableSeats: 3, createdAt: '', updatedAt: '' }

test('login, find an event, book, and cancel with the frontend API contract', async ({ page }) => {
  let booking: Record<string, unknown> | null = null
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const respond = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (path === '/api/v1/auth/refresh') return respond(401, { error: { code: 'UNAUTHENTICATED', message: 'No session' } })
    if (path === '/api/v1/auth/login') return respond(200, { accessToken: 'test-access-token', user })
    if (path === '/api/v1/events' || path === '/api/v1/events/search') return respond(200, { events: [event] })
    if (path === '/api/v1/events/event-1/book') {
      const tickets = (request.postDataJSON() as { tickets: number }).tickets
      event.availableSeats -= tickets
      booking = { id: 'booking-1', eventId: event.id, eventCode: event.eventCode, eventName: event.name, venue: event.venue, startsAt: event.startsAt, tickets, totalPrice: '999.98', bookedAt: '2029-01-01T10:00:00.000Z', status: 'CONFIRMED', cancelledAt: null, canCancel: true }
      return respond(201, { booking })
    }
    if (path === '/api/v1/bookings/me') return respond(200, { bookings: booking ? [booking] : [] })
    if (path === '/api/v1/bookings/booking-1/cancel') {
      event.availableSeats += 2
      booking = { ...booking, status: 'CANCELLED', cancelledAt: '2029-01-02T10:00:00.000Z', canCancel: false }
      return respond(200, { booking })
    }
    return respond(404, { error: { code: 'NOT_FOUND', message: 'Unexpected test request' } })
  })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  if (process.env.CAPTURE_DOCS) await page.screenshot({ path: '../docs/images/frontend-login.png', fullPage: true, animations: 'disabled' })
  await page.getByLabel('Email').fill('user@example.com')
  await page.getByLabel('Password').fill('example-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Good things are happening.' })).toBeVisible()
  if (process.env.CAPTURE_DOCS) {
    await page.screenshot({ path: '../docs/images/frontend-events.png', fullPage: true, animations: 'disabled' })
    await page.setViewportSize({ width: 375, height: 812 })
    await page.screenshot({ path: '../docs/images/frontend-mobile.png', fullPage: true, animations: 'disabled' })
    await page.setViewportSize({ width: 1280, height: 720 })
  }
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 812 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.getByLabel('Name').fill('Technology')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page.getByText('Technology Conference')).toBeVisible()
  await page.getByRole('button', { name: 'Book tickets' }).click()
  await page.getByLabel('Number of tickets').fill('2')
  await expect(page.getByText('₹999.98')).toBeVisible()
  const labelFits = await page.getByRole('button', { name: 'Book seats' }).evaluate((button) => {
    const label = button.querySelector('span')
    return !!label && label.scrollWidth <= label.clientWidth
  })
  expect(labelFits).toBe(true)
  if (process.env.CAPTURE_DOCS) {
    await page.waitForTimeout(500) // Let the installed glass label finish its width transition before capture.
    await page.screenshot({ path: '../docs/images/frontend-booking.png', fullPage: true, animations: 'disabled' })
  }
  await page.getByRole('button', { name: 'Book seats' }).click()
  await expect(page.getByText('Your booking is confirmed')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page.getByRole('link', { name: 'My bookings' }).click()
  await expect(page.getByRole('heading', { name: 'Technology Conference' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel booking' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel booking' }).click()
  await expect(page.getByText('Booking cancelled. Your seats have been returned.')).toBeVisible()
  await expect(page.getByText('TECH-2030 · cancelled')).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
  if (process.env.CAPTURE_DOCS) await page.screenshot({ path: '../docs/images/frontend-history.png', fullPage: true, animations: 'disabled' })
})
