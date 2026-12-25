import { expect, test } from 'vitest'
import { PostNav } from './postNav'

const older = { date: 20250101, title: 'A & B' }
const newer = { date: 20250303, title: 'C' }

test('links to the older post first, then to the newer one', () => {
  const html = String(<PostNav older={older} newer={newer} />)
  expect(html.match(/(?<=href=")[^"]+/g)).toEqual([
    '/posts/20250101',
    '/posts/20250303',
  ])
  expect(html).toContain('A &amp; B')
})

test.each([
  ['newest', { older, newer: undefined }, '前の記事', '次の記事'],
  ['oldest', { older: undefined, newer }, '次の記事', '前の記事'],
])('has only one link on the %s post', (_, posts, shown, hidden) => {
  const html = String(<PostNav {...posts} />)
  expect(html).toContain(shown)
  expect(html).not.toContain(hidden)
})

test('shows nothing when there is no other post', () => {
  expect(String(<PostNav older={undefined} newer={undefined} />)).toBe('')
})
