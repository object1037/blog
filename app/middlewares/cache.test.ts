import { Hono } from 'hono'
import { etag } from 'hono/etag'
import { describe, expect, it } from 'vitest'
import { cacheable, noStoreByDefault } from './cache'

const NO_STORE = 'private, no-store'
const EDGE = 'Cloudflare-CDN-Cache-Control'

const app = new Hono()
app.use(noStoreByDefault)
app.get('/plain', (c) => c.text('ok'))
app.get('/redirect', (c) => c.redirect('/plain'))
app.get('/error', () => {
  throw new Error('failed')
})
app.onError((_, c) => c.text('error', 500))
app.get(
  '/cached/:status',
  cacheable({ tag: 'posts', browser: 'public, max-age=60' }),
  etag(),
  (c) => c.text('ok', c.req.param('status') === '404' ? 404 : 200),
)

const get = (url: string, headers = {}) =>
  app.request(url, { headers }, { RP_ID: 'blog.example.com' })

describe('noStoreByDefault', () => {
  it.each(['/plain', '/redirect', '/error', '/missing'])(
    'keeps %s out of the cache',
    async (path) => {
      const { headers } = await get(`https://blog.example.com${path}`)
      expect(headers.get('Cache-Control')).toBe(NO_STORE)
      expect(headers.get(EDGE)).toBeNull()
    },
  )
})

describe('cacheable', () => {
  it('sets separate lifetimes for browsers and the edge, and a tag', async () => {
    const { headers } = await get('https://blog.example.com/cached/200')
    expect(headers.get('Cache-Control')).toBe('public, max-age=60')
    expect(headers.get(EDGE)).toBe('public, max-age=86400')
    expect(headers.get('Cache-Tag')).toBe('posts')
  })

  it('does not cache a missing page, which may be created later', async () => {
    const { headers } = await get('https://blog.example.com/cached/404')
    expect(headers.get('Cache-Control')).toBe(NO_STORE)
    expect(headers.get(EDGE)).toBeNull()
  })

  // The cache ignores the host, but pages contain their own URL
  it('does not cache a page requested through another host', async () => {
    const { headers } = await get('https://abc-blog.workers.dev/cached/200')
    expect(headers.get('Cache-Control')).toBe(NO_STORE)
    expect(headers.get(EDGE)).toBeNull()
  })

  // Workers Cache replaces the stored headers with those of the 304
  it('sets the same headers when nothing has changed', async () => {
    const url = 'https://blog.example.com/cached/200'
    const tag = (await get(url)).headers.get('ETag') ?? ''
    const res = await get(url, { 'If-None-Match': tag })
    expect(res.status).toBe(304)
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=60')
    expect(res.headers.get(EDGE)).toBe('public, max-age=86400')
    expect(res.headers.get('Cache-Tag')).toBe('posts')
  })
})
