import { expect, test } from 'vitest'
import { toSiteMetadata } from './siteMetadata'

const base = 'https://example.com/posts/1'
const parse = (tags: Record<string, string>, titleTag = '') =>
  toSiteMetadata(new Map(Object.entries(tags)), titleTag, base)

test('OGP comes before the other tags', () => {
  expect(
    parse(
      {
        description: 'plain description',
        'twitter:title': 'twitter title',
        'twitter:image': 'https://example.com/twitter.png',
        'og:title': 'og title',
        'og:description': 'og description',
        'og:image': 'https://example.com/og.png',
      },
      'title tag',
    ),
  ).toEqual({
    title: 'og title',
    description: 'og description',
    image: 'https://example.com/og.png',
  })
})

test('falls back to the title tag and the plain description', () => {
  expect(
    parse({ 'og:title': ' ', description: 'plain' }, '\n  title\n  tag '),
  ).toEqual({ title: 'title tag', description: 'plain', image: undefined })
})

test('decodes character references', () => {
  expect(
    parse({
      'og:title': 'A &amp; B &#x1F600;',
      'og:image': '/i.png?a=1&amp;b=2',
    }),
  ).toMatchObject({
    title: 'A & B 😀',
    image: 'https://example.com/i.png?a=1&b=2',
  })
})

test('keeps unescaped ampersands in URLs, like browsers do', () => {
  const image = 'https://example.com/i.png?w=1&region=jp&copy=2'
  expect(parse({ 'og:title': 't', 'og:image': image })?.image).toBe(image)
})

test.each(['http://example.com/a.png', 'javascript:alert(1)', 'https://'])(
  'does not use %s as an image',
  (image) => {
    expect(parse({ 'og:title': 't', 'og:image': image })?.image).toBeUndefined()
  },
)

test('there is no metadata without a title', () => {
  expect(parse({ 'og:description': 'description' })).toBeUndefined()
})

test('ignores text that was decoded with the wrong charset', () => {
  expect(parse({}, '\uFFFD\uFFFD{')).toBeUndefined()
})
