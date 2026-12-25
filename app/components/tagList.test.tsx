import { expect, test } from 'vitest'
import { TagList } from './tagList'

test.each([
  ['C#', '/tags/C%23'],
  ['CI/CD', '/tags/CI%2FCD'],
  ['100%', '/tags/100%25'],
])('links the tag %s to %s', (name, href) => {
  const html = String(<TagList tags={[{ name, count: 0 }]} />)
  expect(html).toContain(`href="${href}"`)
})
