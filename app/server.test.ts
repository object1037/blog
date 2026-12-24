import { serializeSigned } from 'hono/utils/cookie'
import { describe, expect, test, vi } from 'vitest'

vi.mock('hono/dev', () => ({ showRoutes: () => {} }))
const save = vi.hoisted(() => vi.fn())
vi.mock('./services/db', async (importOriginal) => {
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
    ...(await importOriginal<typeof import('./services/db')>()),
    createPost: async (_db: unknown, saved: unknown) => {
      save(saved)
      return 'saved'
    },
    updatePost: async (_db: unknown, _id: number, saved: unknown) => {
      save(saved)
      return 'saved'
    },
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

const login = async () => ({
  Cookie: await serializeSigned('sessionId', 'id', 's'),
})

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
      headers: await login(),
      ...(method === 'PUT' && { body }),
    })
    expect(res.status).toBe(200)
    const tag = tagOf(await request(url))
    expect(purge).toHaveBeenCalledExactlyOnceWith({ tags: [tag] })
  })
})

test.each([
  ['POST', '/new'],
  ['PUT', '/api/posts/1'],
])('%s %s keeps the image out of the database', async (method, path) => {
  save.mockClear()
  const body = new FormData()
  body.append(
    'content',
    '---\ndate: 20250101\ntitle: t\ndescription: d\ntags: []\npublic: true\nimage: https://example.com/a.png\n---\n',
  )
  const res = await request(path, { method, headers: await login(), body })
  expect(res.status).toBe(200)
  expect(save).toHaveBeenCalledOnce()
  // There is no such column. The image is read from the content
  expect(save.mock.calls[0]?.[0]).not.toHaveProperty('image')
})
