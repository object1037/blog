import { serializeSigned } from 'hono/utils/cookie'
import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('hono/dev', () => ({ showRoutes: () => {} }))
const save = vi.hoisted(() => vi.fn())
const markdown = vi.hoisted(
  () => '---\ndate: 20250101\ntitle: Title\npublic: true\n---\nHello',
)
const getPublicPosts = vi.hoisted(() => vi.fn())
vi.mock('./services/db', async (importOriginal) => {
  const post = {
    id: 1,
    date: 20250101,
    title: 'Title',
    description: '',
    content: markdown,
    public: true,
    tags: ['tag'],
  }
  getPublicPosts.mockImplementation(async () => [post])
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
    getPublicPosts,
    getOgPosts: async () => [post],
    getPostsWithTag: async () => [post],
    getTags: async () => [{ name: 'tag', count: 1 }],
    deletePost: async () => {},
    getAdjacentPosts: async () => ({
      older: { date: 20241231, title: 'Older' },
      newer: undefined,
    }),
    getPostByDate: async (
      _db: unknown,
      date: number,
      allowPrivate?: boolean,
    ) => {
      if (date === post.date) return post
      if (date !== 20250102 || !allowPrivate) return undefined
      return {
        ...post,
        date,
        title: 'Draft',
        content:
          '---\ndate: 20250102\ntitle: Draft\ndescription: d\ntags: [wip]\npublic: false\n---\nHello',
        // Only public posts have their tags in the database
        tags: [],
      }
    },
  }
})

const purge = vi.fn(async (_options: { tags: string[] }) => ({
  success: true,
  errors: [],
}))

const bucket = {
  get: vi.fn(async () => ({ body: 'image', httpEtag: '"etag"' })),
  head: vi.fn(async () => ({ etag: '0123456789' })),
  list: vi.fn(async (_options?: R2ListOptions) => ({
    objects: [] as { key: string }[],
  })),
  put: vi.fn(async () => ({})),
  delete: vi.fn(async () => {}),
}

const runModel = vi.fn(async () => ({ response: '続き．' }))

const request = async (path: string, init: RequestInit = {}) => {
  const { default: app } = await import('./server')
  const env = {
    SECRET: 's',
    RP_ID: 'localhost',
    KV: { get: async () => '' },
    BUCKET: bucket,
    AI: { run: runModel },
  }
  return app.request(path, init, env, {
    cache: { purge },
  } as unknown as ExecutionContext)
}

afterEach(() => {
  vi.clearAllMocks()
})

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

test.each([
  '/',
  '/?cursor=20250102',
  '/tags',
  '/tags/tag',
  '/posts/20250101',
  '/feed.xml',
])('%s is cached until a post changes', async (path) => {
  const res = await request(path)
  expect(res.status).toBe(200)
  expect(res.headers.get('Cache-Control')).toBe('no-cache')
  expect(res.headers.get('Cloudflare-CDN-Cache-Control')).toBe(
    'public, max-age=86400',
  )
  expect(res.headers.get('Cache-Tag')).toBe('posts')
})

test.each([
  ['/posts/20250101?utm_source=x', '/posts/20250101'],
  ['/tags/tag?utm_source=x', '/tags/tag'],
  ['/?utm_source=x', '/'],
  // Each page of the list has its own posts
  ['/?cursor=20250102&utm_source=x', '/?cursor=20250102'],
])('%s names %s as its URL', async (path, url) => {
  const html = await (await request(path)).text()
  expect(html).toContain(`rel="canonical" href="http://localhost${url}"`)
  expect(html).not.toContain('utm_source')
})

test.each(['C#', 'CI/CD', '100%', '日本語'])(
  'finds the posts tagged %s',
  async (tag) => {
    const res = await request(`/tags/${encodeURIComponent(tag)}`)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain(`<title>Tag: ${tag} |`)
  },
)

test.each([
  '/missing',
  '/posts/20250102',
  '/posts/abc',
  '/posts/abc/og.png',
  '/images/abc.webp',
])('%s shows the 404 page', async (path) => {
  const res = await request(path)
  expect(res.status).toBe(404)
  const html = await res.text()
  expect(html).toContain('<title>404 Not Found |')
  expect(html).toMatch(/<h1[^>]*>404 Not Found<\/h1>/)
})

test('shows the 404 page when editing a post without a valid date', async () => {
  const res = await request('/posts/abc/edit', { headers: await login() })
  expect(res.status).toBe(404)
  expect(res.headers.get('Content-Type')).toContain('text/html')
})

test('goes back to the first page when the cursor is not a number', async () => {
  const res = await request('/?cursor=abc')
  expect(res.status).toBe(302)
  expect(res.headers.get('Location')).toBe('/')
})

test('has a title on the error page', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  bucket.list.mockRejectedValueOnce(new Error('unavailable'))
  const res = await request('/images', { headers: await login() })
  expect(res.status).toBe(500)
  const html = await res.text()
  expect(html).toContain('<title>500 Internal Server Error |')
  expect(html).toMatch(/<h1[^>]*>500 Internal Server Error<\/h1>/)
  log.mockRestore()
})

test('links a post to the ones before and after it', async () => {
  const html = await (await request('/posts/20250101')).text()
  expect(html).toContain('href="/posts/20241231"')
})

describe('feed', () => {
  test('has the newest public posts', async () => {
    const res = await request('/feed.xml')
    expect(res.headers.get('Content-Type')).toBe(
      'application/atom+xml; charset=utf-8',
    )
    expect(getPublicPosts).toHaveBeenCalledExactlyOnceWith(undefined, 20)
    expect(await res.text()).toContain(
      '<id>http://localhost/posts/20250101</id>',
    )
  })

  test('is not sent again to readers that already have it', async () => {
    const etag = (await request('/feed.xml')).headers.get('ETag') ?? ''
    const res = await request('/feed.xml', {
      headers: { 'If-None-Match': etag },
    })
    expect(res.status).toBe(304)
    expect(res.headers.get('Cache-Tag')).toBe('posts')
  })

  test.each(['/', '/posts/20250101', '/missing'])(
    'can be found from %s',
    async (path) => {
      const html = await (await request(path)).text()
      const head = html.slice(0, html.indexOf('</head>'))
      expect(head).toMatch(
        /<link rel="alternate" type="application\/atom\+xml"[^>]* href="\/feed.xml"/,
      )
      expect(html).toMatch(/<a href="\/feed.xml"/)
    },
  )
})

describe('Markdown of a post', () => {
  const get = (accept: string, path = '/posts/20250101') =>
    request(path, { headers: { Accept: accept } })

  test.each([
    ['Claude Code', 'text/markdown, text/html, */*'],
    ['Cursor', 'text/markdown,text/html;q=0.9,*/*;q=0.5'],
  ])('is served as it was written to %s', async (_, accept) => {
    const res = await get(accept)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8')
    expect(await res.text()).toBe(markdown)
  })

  test.each([
    ['browsers', 'text/html,application/xml;q=0.9,image/webp,*/*;q=0.8'],
    ['clients without a preference', '*/*'],
    ['clients that prefer HTML', 'text/html, text/markdown;q=0.5'],
  ])('is not served to %s', async (_, accept) => {
    const res = await get(accept)
    expect(res.headers.get('Content-Type')).toContain('text/html')
  })

  test.each(['text/html', 'text/markdown'])(
    'is cached apart from the page (%s)',
    async (accept) => {
      const { headers } = await get(accept)
      expect(headers.get('Vary')).toBe('Accept')
      expect(headers.get('Cache-Tag')).toBe('posts')
    },
  )

  test('does not exist for a private post', async () => {
    const res = await get('text/markdown', '/posts/20250102')
    expect(res.status).toBe(404)
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
  })
})

describe('preview of a private post', () => {
  const path = '/posts/20250102/preview'

  test('needs a login', async () => {
    const res = await request(path)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe(
      `/login?nextPath=${encodeURIComponent(path)}`,
    )
    expect((await request('/posts/20250102')).status).toBe(404)
  })

  test('shows the page as it will be, but is never cached', async () => {
    const res = await request(path, { headers: await login() })
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
    expect(res.headers.get('Cloudflare-CDN-Cache-Control')).toBeNull()
    expect(res.headers.get('Cache-Tag')).toBeNull()

    const html = await res.text()
    expect(html).toContain('Hello')
    expect(html).toContain('href="/tags/wip"')
    expect(html).toContain('href="/posts/20250102/edit"')
    expect(html).toContain(
      'rel="canonical" href="http://localhost/posts/20250102"',
    )
  })

  test('leads to the real page once there is one', async () => {
    const init = { headers: await login() }
    const res = await request('/posts/20250101/preview', init)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe('/posts/20250101')
  })

  test('does not exist without a post', async () => {
    const init = { headers: await login() }
    expect((await request('/posts/20250103/preview', init)).status).toBe(404)
  })
})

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

const savePost = async (
  method: string,
  path: string,
  line = '',
  isPublic = true,
) => {
  const body = new FormData()
  body.append(
    'content',
    `---\ndate: 20250101\ntitle: t\ndescription: d\ntags: []\npublic: ${isPublic}\n${line}\n---\n`,
  )
  return request(path, { method, headers: await login(), body })
}

describe.each([
  ['POST', '/new'],
  ['PUT', '/api/posts/1'],
])('%s %s', (method, path) => {
  test('asks for a generated image', async () => {
    const res = await savePost(method, path)
    expect(await res.json()).toEqual({
      date: 20250101,
      ogPost: { title: 't', date: 20250101 },
    })
  })

  test('keeps the image out of the database', async () => {
    const line = 'image: https://example.com/a.png'
    const res = await savePost(method, path, line)
    expect(await res.json()).toEqual({ date: 20250101, ogPost: null })
    expect(save).toHaveBeenCalledOnce()
    // There is no such column. The image is read from the content
    expect(save.mock.calls[0]?.[0]).not.toHaveProperty('image')
  })
})

describe('OGP images', () => {
  const url = '/posts/20250101/og.png'
  const privateUrl = '/posts/20250102/og.png'
  const png = (size = 1) =>
    new File([new Uint8Array(size)], 'og.png', { type: 'image/png' })
  const upload = async (path: string, file: File) => {
    const body = new FormData()
    body.append('file', file)
    return request(path, { method: 'PUT', headers: await login(), body })
  }

  test('serves the image of a post until a post changes', async () => {
    const res = await request(url)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('image/png')
    expect(res.headers.get('Cache-Tag')).toBe('posts')
    expect(bucket.get).toHaveBeenCalledExactlyOnceWith('og/localhost/1.png')
  })

  test('has no image for private or missing posts', async () => {
    const res = await request(privateUrl)
    expect(res.status).toBe(404)
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
  })

  test('links the page to its image', async () => {
    const res = await request('/posts/20250101')
    const html = await res.text()
    const head = html.slice(0, html.indexOf('</head>'))
    expect(head).toContain('/posts/20250101/og.png?v=01234567')
  })

  test('needs a login to replace an image', async () => {
    const body = new FormData()
    body.append('file', png())
    const res = await request(url, { method: 'PUT', body })
    expect(res.status).toBe(302)
    expect(bucket.put).not.toHaveBeenCalled()
  })

  test('stores a PNG under the id of the post', async () => {
    const res = await upload(url, png(1024 * 1024))
    expect(res.status).toBe(200)
    expect(bucket.put).toHaveBeenCalledExactlyOnceWith(
      'og/localhost/1.png',
      expect.any(File),
      { httpMetadata: { contentType: 'image/png' } },
    )
    // Purges are limited, so the client asks for one after all uploads
    expect(purge).not.toHaveBeenCalled()
  })

  test.each([
    ['another type', new File(['x'], 'og.webp', { type: 'image/webp' })],
    ['more than 1 MB', png(1024 * 1024 + 1)],
  ])('refuses %s', async (_, file) => {
    expect((await upload(url, file)).status).toBe(400)
    expect(bucket.put).not.toHaveBeenCalled()
  })

  test('does not store an image for a private post', async () => {
    expect((await upload(privateUrl, png())).status).toBe(404)
    expect(bucket.put).not.toHaveBeenCalled()
  })

  test('purges the posts on request', async () => {
    const path = '/api/purge-posts'
    expect((await request(path, { method: 'POST' })).status).toBe(302)
    expect(purge).not.toHaveBeenCalled()

    const res = await request(path, { method: 'POST', headers: await login() })
    expect(res.status).toBe(204)
    expect(purge).toHaveBeenCalledExactlyOnceWith({ tags: ['posts'] })
  })

  test('deletes the image together with the post', async () => {
    const init = { method: 'DELETE', headers: await login() }
    expect((await request('/api/posts/1', init)).status).toBe(204)
    expect(bucket.delete).toHaveBeenCalledExactlyOnceWith('og/localhost/1.png')
  })

  test('deletes the post even if its image cannot be deleted', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    bucket.delete.mockRejectedValueOnce(new Error('unavailable'))
    const init = { method: 'DELETE', headers: await login() }
    expect((await request('/api/posts/1', init)).status).toBe(204)
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
  })

  test('deletes the image once the post has its own', async () => {
    const line = 'image: https://example.com/a.png'
    const res = await savePost('PUT', '/api/posts/1', line)
    expect(res.status).toBe(200)
    expect(bucket.delete).toHaveBeenCalledExactlyOnceWith('og/localhost/1.png')
    // Otherwise the image could be cached again before it is gone
    expect(bucket.delete).toHaveBeenCalledBefore(purge)
  })

  test('deletes the image once the post is private', async () => {
    await savePost('PUT', '/api/posts/1', '', false)
    expect(bucket.delete).toHaveBeenCalledExactlyOnceWith('og/localhost/1.png')
  })

  test('keeps the image of a post without its own', async () => {
    await savePost('PUT', '/api/posts/1')
    expect(bucket.delete).not.toHaveBeenCalled()
  })

  test('saves the post even if its old image cannot be deleted', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    bucket.delete.mockRejectedValueOnce(new Error('unavailable'))
    const line = 'image: https://example.com/a.png'
    const res = await savePost('PUT', '/api/posts/1', line)
    expect(await res.json()).toEqual({ date: 20250101, ogPost: null })
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
  })

  describe('that are not used', () => {
    const path = '/api/unused-og-images'
    const listed = (...ids: number[]) => ({
      objects: ids.map((id) => ({ key: `og/localhost/${id}.png` })),
    })

    test('are deleted on request', async () => {
      bucket.list.mockResolvedValueOnce(listed(1, 2, 3))
      const init = { method: 'DELETE', headers: await login() }
      expect((await request(path, init)).status).toBe(204)
      // Production and previews share the bucket
      expect(bucket.list).toHaveBeenCalledExactlyOnceWith({
        prefix: 'og/localhost/',
      })
      expect(bucket.delete).toHaveBeenCalledExactlyOnceWith([
        'og/localhost/2.png',
        'og/localhost/3.png',
      ])
      expect(purge).toHaveBeenCalledExactlyOnceWith({ tags: ['posts'] })
    })

    test('need no purge when there are none', async () => {
      bucket.list.mockResolvedValueOnce(listed(1))
      const init = { method: 'DELETE', headers: await login() }
      expect((await request(path, init)).status).toBe(204)
      expect(bucket.delete).not.toHaveBeenCalled()
      expect(purge).not.toHaveBeenCalled()
    })

    test('need a login to be deleted', async () => {
      expect((await request(path, { method: 'DELETE' })).status).toBe(302)
      expect(bucket.list).not.toHaveBeenCalled()
    })
  })
})

describe('AI suggestions', () => {
  const askForSuggestion = async () =>
    request('/api/get-prediction', {
      method: 'POST',
      headers: { ...(await login()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ before: '前の文．', after: '後の文．' }),
    })

  test('continue the text at the cursor', async () => {
    const res = await askForSuggestion()
    expect(await res.json()).toEqual({
      response: '続き．',
      unavailableModel: null,
    })
    expect(JSON.stringify(runModel.mock.calls[0])).toContain(
      '<after>後の文．</after>',
    )
  })

  test('tell when the daily allocation is used up', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    runModel.mockRejectedValueOnce(new Error('4006: used up'))
    expect((await askForSuggestion()).status).toBe(429)
    runModel.mockRejectedValueOnce(new Error('3040: no capacity'))
    expect((await askForSuggestion()).status).toBe(500)
    log.mockRestore()
  })
})
