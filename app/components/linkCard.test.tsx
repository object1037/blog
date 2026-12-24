import { renderToReadableStream } from 'hono/jsx/streaming'
import { afterEach, expect, test, vi } from 'vitest'
import { linkCardHtml } from '../lib/linkCard'
import { LinkCard } from './linkCard'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a page that cannot be read gets a finished card, not a skeleton', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 403 }))
  const link = { url: 'https://example.com/a', label: 'example.com/a' }
  const stream = renderToReadableStream(
    <LinkCard link={link} skeleton={linkCardHtml(link)} />,
  )
  const html = await new Response(stream).text()

  const loaded = html.slice(html.indexOf('data-hono-target'))
  expect(loaded).toContain('<span class="link_card_title">example.com</span>')
  expect(loaded).toContain('<span class="link_card_url">example.com/a</span>')
  expect(loaded).not.toContain('link_card_image')
})
