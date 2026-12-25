import { afterEach, expect, test, vi } from 'vitest'
import { createPredictor } from './predictor'

const a = { before: 'a', after: '' }
const ab = { before: 'ab', after: '' }

/** Replies only when told to, and rejects when aborted like the real one */
const mockFetch = () => {
  const replies: ((response: string) => void)[] = []
  vi.stubGlobal(
    'fetch',
    (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason))
        replies.push((response) =>
          resolve(Response.json({ response, unavailableModel: null })),
        )
      }),
  )
  return replies
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('keeps the line breaks of the suggestion', async () => {
  const replies = mockFetch()
  const result = createPredictor().predict(a)
  replies[0]?.('\n\nb')
  expect(await result).toEqual({ text: '\n\nb', unavailableModel: null })
})

test('sends the text on both sides of the cursor', async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json({ response: 'b', unavailableModel: null }),
  )
  vi.stubGlobal('fetch', fetch)
  await createPredictor().predict({ before: 'a', after: 'c' })
  expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({
    before: 'a',
    after: 'c',
  })
})

test('drops the reply to an older text', async () => {
  const replies = mockFetch()
  const { predict } = createPredictor()
  const older = predict(a)
  const newer = predict(ab)
  replies[0]?.('old')
  replies[1]?.('new')
  expect(await older).toBeNull()
  expect(await newer).toMatchObject({ text: 'new' })
})

test('drops the reply after a cancel, without logging an error', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const replies = mockFetch()
  const { predict, cancel } = createPredictor()
  const result = predict(a)
  // The reply has arrived, but is not read yet
  replies[0]?.('late')
  cancel()
  expect(await result).toBeNull()
  expect(log).not.toHaveBeenCalled()
})

const redirected = () =>
  Object.defineProperty(new Response('login page'), 'redirected', {
    value: true,
  })

test.each([
  ['the daily allocation', () => new Response('', { status: 429 }), /used up/],
  ['the session', redirected, /Session expired/],
  ['the server', () => new Response('', { status: 500 }), /Failed to get/],
  ['the reply', () => new Response('not json'), /Failed to get/],
])('tells when %s is the problem', async (_label, reply, message) => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async () => reply())
  expect(await createPredictor().predict(a)).toEqual({
    error: expect.stringMatching(message),
  })
  expect(log).toHaveBeenCalledOnce()
})
