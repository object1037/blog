import { expect, test } from 'vitest'
import { parseMarkdown } from './markdown'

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
      errors: expect.arrayContaining(['Must be an 8-digit date like 20250101']),
    })
  },
)

test('rejects dates that do not exist', () => {
  expect(parseMarkdown(markdown('date: 20250230'))).toEqual({
    success: false,
    errors: ['Invalid date'],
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
    errors: ['image must be an uploaded image or an https:// URL'],
  })
})
