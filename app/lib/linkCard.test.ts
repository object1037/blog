import { expect, test } from 'vitest'
import { linkCardHtml } from './linkCard'

const link = { url: 'https://example.com/a', label: 'example.com/a' }
const classes = (html: string) =>
  [...html.matchAll(/class="(\w+)"/g)].map((match) => match[1])

test('the skeleton has the same layout as a loaded card', () => {
  const skeleton = linkCardHtml(link)
  const loaded = linkCardHtml(link, {
    title: 'Title',
    description: 'Description',
    image: 'https://example.com/a.png',
  })
  expect(classes(skeleton)).toEqual(classes(loaded))
  expect(skeleton).toContain('example.com/a</span>')
  expect(skeleton).not.toContain('<img')
  expect(loaded).toContain('<img')
})

test('a page without an image leaves no room for one', () => {
  const html = linkCardHtml(link, {
    title: 'Title',
    description: undefined,
    image: undefined,
  })
  expect(classes(html)).not.toContain('link_card_image')
})

test('text and URLs from the page are escaped', () => {
  const html = linkCardHtml(link, {
    title: '<script>alert(1)</script>',
    description: '"&\'',
    image: 'https://example.com/a.png?a="><script>',
  })
  expect(html).not.toContain('<script>')
  expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
  expect(html).toContain('&quot;&amp;')
})
