import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { getColoredRanges, tokenTypes } from './highlight'

/** The colored parts of the code, as [text, type] */
const colorsOf = (code: string, language: string) =>
  getColoredRanges(code, language)?.map(({ type, start, end }) => [
    code.slice(start, end),
    type,
  ])

test('colors the same types as the stylesheet', () => {
  const css = readFileSync('app/styles/highlight.css', 'utf8')
  const styled = [...css.matchAll(/::highlight\(([\w-]+)\)/g)].map(
    ([, type]) => type,
  )
  expect([...tokenTypes].sort()).toEqual([...new Set(styled)].sort())
})

test('colors template strings, and the code in them', () => {
  const colors = colorsOf('`a $' + '{b + 1}`', 'ts')
  expect(colors).toContainEqual(['a ', 'string'])
  expect(colors).toContainEqual(['+', 'operator'])
  expect(colors).toContainEqual(['1', 'number'])
})

test('colors the parts of a JSX tag separately', () => {
  const colors = colorsOf('<a href="b" c={1}>d</a>', 'tsx')
  expect(colors).toContainEqual(['a', 'tag'])
  expect(colors).toContainEqual(['href', 'attr-name'])
  expect(colors).toContainEqual(['b', 'attr-value'])
  expect(colors).toContainEqual(['1', 'number'])
})

test('does not take the text between JSX tags for code', () => {
  const colors = colorsOf('<p>this is in the text</p>', 'tsx')
  expect(colors?.map(([, type]) => type)).not.toContain('keyword')
})

test('gives text without a color of its own that of what it is in', () => {
  expect(colorsOf('**a**', 'markdown')).toContainEqual(['a', 'bold'])
})

test('colors code blocks in Markdown by their language', () => {
  const markdown = (language: string) =>
    `\`\`\`${language}\nconst a = 1\n\`\`\`\n`
  expect(colorsOf(markdown('ts'), 'markdown')).toContainEqual([
    'const',
    'keyword',
  ])
  expect(colorsOf(markdown('unknown'), 'markdown')).not.toContainEqual([
    'const',
    'keyword',
  ])
})

test('never colors the same text twice', () => {
  const code = readFileSync('app/islands/editor.tsx', 'utf8')
  let last = 0
  for (const { start, end } of getColoredRanges(code, 'tsx') ?? []) {
    expect(start).toBeGreaterThanOrEqual(last)
    expect(end).toBeGreaterThan(start)
    last = end
  }
  expect(last).toBeGreaterThan(0)
})

// `extend` is a function that Prism keeps next to the languages
test.each(['', 'unknown', 'extend', 'constructor'])(
  'does not support the language "%s"',
  (language) => {
    expect(getColoredRanges('a', language)).toBeUndefined()
  },
)
