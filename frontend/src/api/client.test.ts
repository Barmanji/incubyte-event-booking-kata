import { afterEach, expect, it, vi } from 'vitest'
import api, { getAccessToken, invalidateSession, refreshAccessToken } from './client'

const originalAdapter = api.defaults.adapter
afterEach(() => { api.defaults.adapter = originalAdapter; invalidateSession() })

it('shares one refresh request between concurrent callers', async () => {
  invalidateSession()
  const adapter = vi.fn(async (config) => ({ data: { accessToken: 'new-token' }, status: 200, statusText: 'OK', headers: {}, config }))
  api.defaults.adapter = adapter
  const [first, second] = await Promise.all([refreshAccessToken(), refreshAccessToken()])
  expect(first).toBe('new-token')
  expect(second).toBe('new-token')
  expect(adapter).toHaveBeenCalledTimes(1)
  expect(getAccessToken()).toBe('new-token')
})

it('does not restore a token after the session was invalidated', async () => {
  invalidateSession()
  let complete: ((value: unknown) => void) | undefined
  api.defaults.adapter = (config) => new Promise((resolve) => { complete = (data) => resolve({ data, status: 200, statusText: 'OK', headers: {}, config }) })
  const refresh = refreshAccessToken()
  await vi.waitFor(() => expect(complete).toBeTypeOf('function'))
  invalidateSession()
  complete?.({ accessToken: 'stale-token' })
  await expect(refresh).rejects.toThrow('Session changed during refresh')
  expect(getAccessToken()).toBeNull()
})
