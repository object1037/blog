import { describe, expect, test } from 'vitest'
import { markdownToBlocks, markdownToParts } from './markdown'

const source = `---
id: 1
title: t
---

# Title

text [ref][r]

- a
  - b

- c

::: note warn
inside

still inside
:::

\`\`\`ts
const a = 1

const b = 2
\`\`\`

https://example.com/card

# Title

[r]: https://example.com
`

test('blocks add up to the same HTML as the whole document', () => {
  const html = markdownToBlocks(source)
    .map((block) => block.html)
    .join('')
  const { parts } = markdownToParts(source)
  expect(html).toBe(parts.map((part) => part.html).join(''))
})

test('each block points at its line in the source, frontmatter included', () => {
  const lines = source.split('\n')
  expect(markdownToBlocks(source).map(({ line = -1 }) => lines[line])).toEqual([
    '# Title',
    'text [ref][r]',
    '- a',
    '::: note warn',
    '```ts',
    'https://example.com/card',
    '# Title',
  ])
})

test('line numbers are the same for CRLF sources', () => {
  const lines = (s: string) => markdownToBlocks(s).map(({ line }) => line)
  expect(lines(source.replaceAll('\n', '\r\n'))).toEqual(lines(source))
})

describe('link cards', () => {
  const cardsIn = (markdown: string) =>
    markdownToParts(markdown).parts.flatMap(({ link }) => link ?? [])

  test('a paragraph with only a URL becomes a card, split from the rest', () => {
    const { parts } = markdownToParts('a\n\nhttps://example.com/b?c=1&d=2\n\ne')
    expect(parts.map(({ link }) => link)).toEqual([
      undefined,
      {
        url: 'https://example.com/b?c=1&d=2',
        label: 'example.com/b?c=1&d=2',
      },
      undefined,
    ])
    expect(parts[0]?.html).toBe('<p>a</p>\n')
    expect(parts[1]?.html).toContain('href="https://example.com/b?c=1&amp;d=2"')
    expect(parts[2]?.html).toBe('<p>e</p>\n')
  })

  test.each([
    'https://example.com',
    '<https://example.com>',
    '::: note\nhttps://example.com\n:::',
    '::: details more\nhttps://example.com\n:::',
  ])('%j has a card', (markdown) => {
    expect(cardsIn(markdown)).toEqual([
      { url: 'https://example.com', label: 'example.com' },
    ])
  })

  test.each([
    'see https://example.com',
    'https://example.com https://example.org',
    'https://example.com\nhttps://example.org',
    '[Example](https://example.com)',
    '[https://example.com](https://example.com)',
    'www.example.com',
    'contact@example.com',
    '# https://example.com',
    '- https://example.com',
    '- https://example.com\n\n- b',
    '> https://example.com',
    '```\nhttps://example.com\n```',
  ])('%j has no card', (markdown) => {
    expect(cardsIn(markdown)).toEqual([])
  })
})

describe('footnotes', () => {
  const render = (markdown: string) =>
    markdownToParts(markdown)
      .parts.map(({ html }) => html)
      .join('')

  test('a definition moves to the end of the document', () => {
    const html = render('a[^1]\n\n[^1]: note\n\nb')
    expect(html).toContain('<p>a<sup class="footnote-ref">')
    expect(html).toMatch(/<p>b<\/p>\n<section class="footnotes"/)
    expect(html).toMatch(/<li id="fn1".*><p>note .*<\/p>\n<\/li>/)
    expect(html).toMatch(/<\/section>\n$/)
  })

  test('a reference does not change the id of its heading', () => {
    expect(render('## Link[^1]\n\n[^1]: note')).toContain('<h2 id="link">')
  })

  test('repeated references share a number', () => {
    const html = render('a[^x] b[^x]\n\n[^x]: note')
    expect(html.match(/\[1\]<\/a>/g)).toHaveLength(2)
  })

  test('a note with only a URL keeps it as text', () => {
    const { parts } = markdownToParts('a[^1]\n\n[^1]: https://example.com')
    expect(parts).toHaveLength(1)
    expect(parts[0]?.html).toContain(
      '<a href="https://example.com">https://example.com</a>',
    )
  })

  test('there is no section without footnotes', () => {
    expect(render('a')).toBe('<p>a</p>\n')
  })

  test('they are a single preview block without a line', () => {
    const blocks = markdownToBlocks('a[^1] b[^2]\n\n[^1]: c\n[^2]: d\n\ne')
    expect(blocks.map(({ line }) => line)).toEqual([0, 5, undefined])
  })
})

test.each(['https://example.com/a.png', '/images/a-hash-1:2.webp'])(
  'keeps quotes in the texts of the image %s',
  (src) => {
    const [part] = markdownToParts(`![a "b" <c>](${src} 'd "e"')`).parts
    expect(part?.html).toContain('alt="a &quot;b&quot; &lt;c&gt;"')
    expect(part?.html).toContain('title="d &quot;e&quot;"')
  },
)

test('ends URLs at Japanese punctuation', () => {
  const [part] = markdownToParts(
    'これ（https://example.com/a）と「https://example.com/b」。',
  ).parts
  expect(part?.html).toBe(
    '<p>これ（<a href="https://example.com/a">https://example.com/a</a>）と「<a href="https://example.com/b">https://example.com/b</a>」。</p>\n',
  )
})

test('does not take file names for links', () => {
  const [part] = markdownToParts('README.md と main.py').parts
  expect(part?.html).toBe('<p>README.md と main.py</p>\n')
})
