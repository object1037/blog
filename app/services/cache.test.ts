import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { purgeCache } from './cache'

const purgeWith = async (executionCtx: object) => {
  const app = new Hono()
  app.post('/', async (c) => {
    await purgeCache(c, 'posts')
    return c.text('saved')
  })
  const res = await app.request(
    '/',
    { method: 'POST' },
    {},
    executionCtx as ExecutionContext,
  )
  return res.text()
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('purgeCache', () => {
  it('purges everything with the tag', async () => {
    const purge = vi.fn(async () => ({ success: true, errors: [] }))
    expect(await purgeWith({ cache: { purge } })).toBe('saved')
    expect(purge).toHaveBeenCalledExactlyOnceWith({ tags: ['posts'] })
  })

  // The post has been saved by then, so the request must not fail
  it.each([
    [
      'is refused',
      async () => ({
        success: false,
        errors: [{ code: 1, message: 'rate limited' }],
      }),
    ],
    [
      'throws',
      async () => {
        throw new Error('unavailable')
      },
    ],
  ])(
    'reports a purge that %s without failing the request',
    async (_, purge) => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      expect(await purgeWith({ cache: { purge } })).toBe('saved')
      expect(log).toHaveBeenCalledOnce()
    },
  )

  it('does nothing where the cache is not available', async () => {
    expect(await purgeWith({})).toBe('saved')
  })
})
