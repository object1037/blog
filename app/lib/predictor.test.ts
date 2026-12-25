import { afterEach, expect, test, vi } from 'vitest'
import { createPredictor } from './predictor'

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

test('returns the suggestion on a single line', async () => {
  const replies = mockFetch()
  const result = createPredictor().predict('a')
  replies[0]?.(' b\nc ')
  expect(await result).toEqual({ text: 'b c', unavailableModel: null })
})

test('drops the reply to an older text', async () => {
  const replies = mockFetch()
  const { predict } = createPredictor()
  const older = predict('a')
  const newer = predict('ab')
  replies[0]?.('old')
  replies[1]?.('new')
  expect(await older).toBeNull()
  expect(await newer).toMatchObject({ text: 'new' })
})

test('drops the reply after a cancel, without logging an error', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const replies = mockFetch()
  const { predict, cancel } = createPredictor()
  const result = predict('a')
  // The reply has arrived, but is not read yet
  replies[0]?.('late')
  cancel()
  expect(await result).toBeNull()
  expect(log).not.toHaveBeenCalled()
})

test('has no suggestion when the request fails', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async () => new Response('error', { status: 500 }))
  expect(await createPredictor().predict('a')).toBeNull()
  expect(log).toHaveBeenCalledOnce()
})
