import { expect, test } from 'vitest'
import { PostCard } from './postCard'

const post = { date: 20250101, title: 't', description: 'd' }
const getLinks = (isPublic: boolean) =>
  String(<PostCard post={{ ...post, public: isPublic }} dash />).match(
    /(?<=href=")[^"]+/g,
  )

test('links public posts to their page', () => {
  expect(getLinks(true)).toEqual(['/posts/20250101', '/posts/20250101/edit'])
})

test('links private posts to their preview, as they have no page', () => {
  expect(getLinks(false)).toEqual([
    '/posts/20250101/preview',
    '/posts/20250101/edit',
  ])
})
