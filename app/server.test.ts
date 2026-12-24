import { expect, test, vi } from 'vitest'

vi.mock('hono/dev', () => ({ showRoutes: () => {} }))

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
  const { default: app } = await import('./server')
  const res = await app.request(path, {}, { SECRET: 's', RP_ID: 'localhost' })
  expect(res.status).toBe(status)
  expect(res.headers.get('Cache-Control')).toBe('private, no-store')
})
