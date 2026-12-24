import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { PURGE_FAILED } from './purgeWarning'
import { uploadOgImages } from './uploadOgImages'

const a = { title: 'a', date: 20250101 }
const b = { title: 'b', date: 20250102 }
const PURGE = 'POST /api/purge-posts'

const render = async () => new Blob(['x'], { type: 'image/png' })
const redirected = () =>
  Object.defineProperty(new Response('login'), 'redirected', { value: true })

const mockFetch = ({
  upload = () => Response.json({ success: true }),
  purge = () => new Response(null, { status: 204 }),
}: {
  upload?: () => Response
  purge?: () => Response
} = {}) => {
  const requests: string[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    requests.push(`${init.method} ${url}`)
    return init.method === 'POST' ? purge() : upload()
  })
  return requests
}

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

test('uploads one by one, then purges once', async () => {
  const requests = mockFetch()
  const onProgress = vi.fn()
  expect(await uploadOgImages([a, b], render, onProgress)).toEqual([])
  expect(requests).toEqual([
    'PUT /posts/20250101/og.png',
    'PUT /posts/20250102/og.png',
    PURGE,
  ])
  expect(onProgress.mock.calls).toEqual([[1], [2]])
  expect(alert).not.toHaveBeenCalled()
})

test('goes on after a failure and returns the failed posts', async () => {
  const requests = mockFetch()
  const failOnA = async (post: typeof a) => {
    if (post === a) throw new Error('no font')
    return render()
  }
  expect(await uploadOgImages([a, b], failOnA)).toEqual([a])
  expect(requests).toEqual(['PUT /posts/20250102/og.png', PURGE])
})

test.each([
  ['the login page', redirected],
  ['a refusal', () => new Response('', { status: 400 })],
])('does not take %s for a success', async (_, upload) => {
  const requests = mockFetch({ upload })
  expect(await uploadOgImages([a, b], render)).toEqual([a, b])
  // Nothing has changed
  expect(requests).not.toContain(PURGE)
})

test.each([
  [
    'was not purged',
    () => new Response(null, { headers: { [PURGE_FAILED]: '1' } }),
  ],
  ['needs a login', redirected],
  ['returns an error', () => new Response('', { status: 500 })],
  [
    'cannot be reached',
    () => {
      throw new TypeError('Failed to fetch')
    },
  ],
])('warns once when the cache %s', async (_, purge) => {
  mockFetch({ purge })
  expect(await uploadOgImages([a], render)).toEqual([])
  expect(alert).toHaveBeenCalledOnce()
})
