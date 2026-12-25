import { type Env, Hono } from 'hono'
import { beforeEach, expect, test, vi } from 'vitest'
import { deleteSession, getSessions } from './session'

const metadata = { createdAt: 1, userAgent: 'browser' }
const kv = {
  // KV may go on listing deleted keys for a minute or more
  list: async () => ({
    keys: ['me', 'a', 'b'].map((id) => ({ name: `session:${id}`, metadata })),
  }),
  delete: vi.fn(async (_key: string) => {}),
}
beforeEach(() => {
  kv.delete.mockClear()
})

const app = new Hono<Env>()
  .use(async (c, next) => {
    c.set('sessionId', 'me')
    await next()
  })
  .post('/:id', async (c) => c.json(await deleteSession(c, c.req.param('id'))))
  .get('/', async (c) => c.json((await getSessions(c)).map(({ id }) => id)))

/** Keeps cookies between requests, like a browser */
const createBrowser = () => {
  const cookies = new Map<string, string>()
  return async (method: string, path: string) => {
    const Cookie = [...cookies].map((pair) => pair.join('=')).join('; ')
    const init = { method, headers: { Cookie } }
    const res = await app.request(path, init, { KV: kv })
    for (const cookie of res.headers.getSetCookie()) {
      const [name = '', value = ''] = cookie.split(';')[0]?.split('=') ?? []
      cookies.set(name, value)
    }
    return res.json()
  }
}

test('hides the sessions it has logged out, even while KV still lists them', async () => {
  const request = createBrowser()
  expect(await request('GET', '/')).toEqual(['me', 'a', 'b'])

  expect(await request('POST', '/a')).toEqual({ loggedOutSelf: false })
  expect(kv.delete).toHaveBeenCalledExactlyOnceWith('session:a')
  expect(await request('GET', '/')).toEqual(['me', 'b'])

  await request('POST', '/b')
  expect(await request('GET', '/')).toEqual(['me'])
})

test('hides its own session as well after logging out', async () => {
  const request = createBrowser()
  expect(await request('POST', '/me')).toEqual({ loggedOutSelf: true })
  expect(kv.delete).toHaveBeenCalledExactlyOnceWith('session:me')
  expect(await request('GET', '/')).toEqual(['a', 'b'])
})
