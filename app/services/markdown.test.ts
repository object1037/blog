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
