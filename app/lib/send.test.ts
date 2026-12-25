import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { alertFailure, send } from './send'

const alert = vi.fn()
beforeEach(() => {
  vi.stubGlobal('alert', alert)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  alert.mockClear()
})

const mockFetch = (status: number, redirected = false) => {
  const res = new Response(null, { status })
  Object.defineProperty(res, 'redirected', { value: redirected })
  vi.stubGlobal('fetch', async () => res)
  return res
}
const remove = () => send('/images/a', { method: 'DELETE' })
const getAlert = async () => {
  await remove().catch((e: unknown) =>
    alertFailure('Failed to delete the image', e),
  )
  return alert.mock.calls[0]?.[0]
}

test('returns the response of a successful request', async () => {
  const res = mockFetch(204)
  expect(await remove()).toBe(res)
})

test('reports a refused request', async () => {
  mockFetch(500)
  expect(await getAlert()).toBe('Failed to delete the image')
})

// The login page answers GET with 200, but other methods with 404
test.each([200, 404])(
  'asks to log in when redirected to the login page (%i)',
  async (status) => {
    mockFetch(status, true)
    expect(await getAlert()).toBe(
      'Failed to delete the image. Session expired. Log in from another tab and try again',
    )
  },
)
