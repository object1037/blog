import { expect, test } from 'vitest'
import { markdownToBlocks, markdownToHtml } from './markdown'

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

# Title

[r]: https://example.com
`

test('blocks add up to the same HTML as the whole document', () => {
  const html = markdownToBlocks(source)
    .map((block) => block.html)
    .join('')
  expect(html).toBe(markdownToHtml(source).html)
})

test('each block points at its line in the source, frontmatter included', () => {
  const lines = source.split('\n')
  expect(markdownToBlocks(source).map(({ line }) => lines[line])).toEqual([
    '# Title',
    'text [ref][r]',
    '- a',
    '::: note warn',
    '```ts',
    '# Title',
  ])
})

test('line numbers are the same for CRLF sources', () => {
  const lines = (s: string) => markdownToBlocks(s).map(({ line }) => line)
  expect(lines(source.replaceAll('\n', '\r\n'))).toEqual(lines(source))
})
