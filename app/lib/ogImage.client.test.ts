import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { renderOgImage } from './ogImage.client'

// Latin is all that takumi draws without loading a font
vi.mock('./siteName', () => ({ SITE_NAME: 'Site' }))

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>'
const FONTS = 'https://fonts.googleapis.com/'
const EMOJI = 'https://cdn.jsdelivr.net/'

const mockFetch = (overrides: Record<string, () => Response> = {}) => {
  const responses: Record<string, () => Response> = {
    '/favicon.svg': () => new Response(svg),
    [FONTS]: () =>
      new Response('', { headers: { 'Content-Type': 'text/css' } }),
    [EMOJI]: () =>
      new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } }),
    ...overrides,
  }
  const fetchMock = vi.fn(async (input: string | URL, _init?: RequestInit) => {
    const found = Object.entries(responses).find(([url]) =>
      String(input).startsWith(url),
    )
    return found?.[1]() ?? new Response('', { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
const failed = () => new Response('', { status: 404 })
const draw = (title: string) => renderOgImage({ title, date: 20250101 })

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('draws a PNG, with emoji', async () => {
  mockFetch()
  const image = await draw('Piano 🎹')
  expect(image.type).toBe('image/png')
  expect(image.size).toBeGreaterThan(1000)
})

test('requests fonts without headers, which Safari would not allow', async () => {
  const fetchMock = mockFetch()
  await draw('Headers')
  const inits = fetchMock.mock.calls
    .filter(([url]) => String(url).startsWith(FONTS))
    .map(([, init]) => init)
  expect(inits.length).toBeGreaterThan(0)
  for (const init of inits) expect(init?.headers).toBeUndefined()
})

test('fails rather than leave out characters', async () => {
  mockFetch()
  await expect(draw('한글')).rejects.toThrow('한')

  // Another emoji, as takumi keeps those it has loaded
  mockFetch({ [EMOJI]: failed })
  await expect(draw('Guitar 🎸')).rejects.toThrow()

  mockFetch({ [FONTS]: failed })
  await expect(draw('No font')).rejects.toThrow()
})
