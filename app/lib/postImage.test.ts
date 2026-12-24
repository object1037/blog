import { expect, test } from 'vitest'
import { imageMarkdown, imageUrl } from './imageFile'
import { getPostImage } from './postImage'

const withImage = (line: string) => `---\ntitle: t\n${line}\n---\n\nbody`
const file = '猫 (1)-hash-1200:630.webp'
const external = 'https://example.com/a.png?b=1'

test.each([
  ['a pasted Markdown image', imageMarkdown(file), imageUrl(file)],
  ['an uploaded image', imageUrl(file), imageUrl(file)],
  ['a path that is not encoded', `/images/${file}`, imageUrl(file)],
  ['an external image', external, external],
])('takes %s', (_, value, expected) => {
  expect(getPostImage(withImage(`image: ${value}`))).toBe(expected)
})

test.each(['', 'image:', 'image: ""'])('is unset for "%s"', (line) => {
  expect(getPostImage(withImage(line))).toBeUndefined()
})
