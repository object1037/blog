import { expect, test } from 'vitest'
import { parseMarkdown } from './postFrontmatter'

const markdown = (dateLine: string) => `---
${dateLine}
title: t
description: d
tags: [a]
public: true
---

body`

test('takes the date from the frontmatter and ignores an id', () => {
  expect(parseMarkdown(markdown('id: 5\ndate: 20250101'))).toEqual({
    success: true,
    frontmatter: {
      date: 20250101,
      title: 't',
      description: 'd',
      tags: ['a'],
      public: true,
    },
  })
})

test.each(['id: 20250101', 'date:', 'date: 2025-01-01'])(
  'asks for an 8-digit date when given "%s"',
  (dateLine) => {
    expect(parseMarkdown(markdown(dateLine))).toEqual({
      success: false,
      errors: expect.arrayContaining([
        'date: Must be an 8-digit date like 20250101',
      ]),
    })
  },
)

test('rejects dates that do not exist', () => {
  expect(parseMarkdown(markdown('date: 20250230'))).toEqual({
    success: false,
    errors: ['date: Invalid date'],
  })
})

test('accepts an image, and a post without one', () => {
  const parse = (line: string) =>
    parseMarkdown(markdown(`date: 20250101\n${line}`))
  expect(parse('image: https://example.com/a.png')).toMatchObject({
    success: true,
    frontmatter: { image: 'https://example.com/a.png' },
  })
  expect(parse('image:')).toMatchObject({ success: true })
})

test.each([
  'http://example.com/a.png',
  '/images/a.png',
  'a.webp',
  'javascript:alert(1)',
  '/images/%-hash-1:2.webp',
])('rejects the image "%s"', (image) => {
  expect(parseMarkdown(markdown(`date: 20250101\nimage: ${image}`))).toEqual({
    success: false,
    errors: ['image: Must be an uploaded image or an https:// URL'],
  })
})

test('names the fields that are left empty or have the wrong type', () => {
  const content =
    '---\ndate: 20250101\ntitle:\ndescription:\ntags: a\npublic:\n---\n'
  expect(parseMarkdown(content)).toEqual({
    success: false,
    errors: [
      'title: Must be text, or "" to leave it empty',
      'description: Must be text, or "" to leave it empty',
      'public: Must be true or false',
      'tags: Must be a list like [a, b]',
    ],
  })
})
