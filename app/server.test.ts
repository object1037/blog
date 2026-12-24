import { serializeSigned } from 'hono/utils/cookie'
import { describe, expect, test, vi } from 'vitest'

vi.mock('hono/dev', () => ({ showRoutes: () => {} }))
vi.mock('./services/db', () => {
  const post = {
    id: 1,
    date: 20250101,
    title: 'Title',
    description: '',
    content: 'Hello',
    public: true,
    tags: ['tag'],
  }
  return {
    getPublicPosts: async () => [post],
    getPostsWithTag: async () => [post],
    getTags: async () => [{ name: 'tag', count: 1 }],
    getPostByDate: async () => post,
  }
})

const purge = vi.fn(async (_options: { tags: string[] }) => ({
  success: true,
  errors: [],
}))

const request = async (path: string, init: RequestInit = {}) => {
  const { default: app } = await import('./server')
  const env = {
    SECRET: 's',
    RP_ID: 'localhost',
    KV: { get: async () => '' },
    BUCKET: {
      get: async () => ({ body: 'image', httpEtag: '"etag"' }),
      put: async () => ({}),
      delete: async () => {},
    },
  }
  return app.request(path, init, env, {
    cache: { purge },
  } as unknown as ExecutionContext)
}

test.each([
  ['/login', 200],
  ['/dashboard', 302],
  ['/new', 302],
  ['/posts/20250101/edit', 302],
  ['/api/ai-models', 302],
  ['/images', 302],
  ['/images/', 301],
  ['/missing', 404],
])('%s (%i) is never cached', async (path, status) => {
  const res = await request(path)
  expect(res.status).toBe(status)
  expect(res.headers.get('Cache-Control')).toBe('private, no-store')
})

test.each(['/', '/?cursor=20250102', '/tags', '/tags/tag', '/posts/20250101'])(
  '%s is cached until a post changes',
  async (path) => {
    const res = await request(path)
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-cache')
    expect(res.headers.get('Cloudflare-CDN-Cache-Control')).toBe(
      'public, max-age=86400',
    )
    expect(res.headers.get('Cache-Tag')).toBe('posts')
  },
)

describe('images', () => {
  // Spaces, commas and Japanese are not allowed in tags
  const url = `/images/${encodeURIComponent('図 1,a-hash-1:2.webp')}`
  const tagOf = (res: Response) => res.headers.get('Cache-Tag')

  test('have their own tag, also when not modified', async () => {
    const res = await request(url)
    expect(res.status).toBe(200)
    expect(tagOf(res)).toMatch(/^image-[!-+\--~]+$/)
    expect(tagOf(await request('/images/b-hash-1:2.webp'))).not.toBe(tagOf(res))

    const notModified = await request(url, {
      headers: { 'If-None-Match': '"etag"' },
    })
    expect(notModified.status).toBe(304)
    expect(tagOf(notModified)).toBe(tagOf(res))
  })

  test.each(['PUT', 'DELETE'])('%s purges only that image', async (method) => {
    purge.mockClear()
    const body = new FormData()
    body.append('file', new File(['x'], 'a.webp', { type: 'image/webp' }))
    const res = await request(url, {
      method,
      headers: { Cookie: await serializeSigned('sessionId', 'id', 's') },
      ...(method === 'PUT' && { body }),
    })
    expect(res.status).toBe(200)
    const tag = tagOf(await request(url))
    expect(purge).toHaveBeenCalledExactlyOnceWith({ tags: [tag] })
  })
})
