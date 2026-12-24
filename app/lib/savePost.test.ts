import { afterEach, expect, test, vi } from 'vitest'
import { PURGE_FAILED } from './purgeWarning'
import { hasUnsavedChanges, savePost } from './savePost'

const mockFetch = (res: Response | Error, redirected = false) => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => {
    if (res instanceof Error) throw res
    Object.defineProperty(res, 'redirected', { value: redirected })
    return res
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('detects edits but ignores line ending differences', () => {
  expect(hasUnsavedChanges('a\nb', 'a\nb')).toBe(false)
  expect(hasUnsavedChanges('a\nb', 'a\r\nb')).toBe(false)
  expect(hasUnsavedChanges('a\nc', 'a\r\nb')).toBe(true)
})

test('creates a post and returns its date', async () => {
  const saved = {
    date: 20250101,
    ogPost: { title: 'a', date: 20250101 },
  }
  const fetchMock = mockFetch(Response.json(saved))
  expect(await savePost('hello')).toEqual({ success: true, ...saved })

  const body = new FormData()
  body.append('content', 'hello')
  expect(fetchMock).toHaveBeenCalledWith('/new', { method: 'POST', body })
})

test('updates the post with the given id', async () => {
  const saved = { date: 20250202, ogPost: null }
  const fetchMock = mockFetch(Response.json(saved))
  expect(await savePost('hello', 7)).toEqual({ success: true, ...saved })

  const body = new FormData()
  body.append('content', 'hello')
  expect(fetchMock).toHaveBeenCalledWith('/api/posts/7', {
    method: 'PUT',
    body,
  })
})

test('returns the validation errors', async () => {
  mockFetch(Response.json({ errors: ['Invalid date'] }, { status: 400 }))
  expect(await savePost('')).toEqual({
    success: false,
    errors: ['Invalid date'],
  })
})

test('does not take the login page for a successful save', async () => {
  mockFetch(new Response('<html></html>'), true)
  const result = await savePost('')
  expect(result).toEqual({
    success: false,
    errors: [expect.stringContaining('Session expired')],
  })
})

test('reports server and network failures', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const failure = { success: false, errors: ['Failed to save the post'] }

  mockFetch(new Response('Internal Server Error', { status: 500 }))
  expect(await savePost('')).toEqual(failure)

  mockFetch(new TypeError('Failed to fetch'))
  expect(await savePost('')).toEqual(failure)
})

test('warns when the post was saved but the cache was not purged', async () => {
  const alert = vi.fn()
  vi.stubGlobal('alert', alert)
  const saved = { date: 20250101, ogPost: null }
  mockFetch(Response.json(saved, { headers: { [PURGE_FAILED]: '1' } }))
  expect(await savePost('hello')).toEqual({ success: true, ...saved })
  expect(alert).toHaveBeenCalledOnce()
})
